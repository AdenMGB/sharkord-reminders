const REMINDER_PREFIX = 'reminder:';
const TICK_MS = 30_000;

let tickTimer;

const reminderKey = (id) => `${REMINDER_PREFIX}${id}`;

const parseDelayMinutes = (value) => {
  const minutes = Number(value);

  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error('Delay must be a positive number of minutes');
  }

  return Math.min(minutes, 60 * 24 * 30);
};

const formatWhen = (fireAt) => new Date(fireAt).toISOString();

const runDueReminders = async (ctx) => {
  const now = Date.now();
  const rows = await ctx.storage.list({ prefix: REMINDER_PREFIX, limit: 100 });
  let cursor = rows;

  while (cursor.length > 0) {
    for (const row of cursor) {
      const reminder = row.value;

      if (!reminder || reminder.fireAt > now) continue;

      try {
        const mention = `<span data-type="mention" data-user-id="${reminder.userId}"></span>`;
        const body = reminder.isSchedule
          ? reminder.content
          : `<p>${mention} ${reminder.content}</p>`;

        await ctx.messages.send(reminder.channelId, body, {
          previews: false
        });

        ctx.push.toUser(reminder.userId, {
          type: 'reminder-fired',
          channelId: reminder.channelId,
          fireAt: reminder.fireAt
        });
      } catch (error) {
        ctx.logger.error(
          'reminder %s failed to deliver: %s',
          row.key,
          error
        );
      }

      await ctx.storage.delete(row.key);
    }

    const lastKey = cursor[cursor.length - 1]?.key;
    if (!lastKey) break;

    cursor = await ctx.storage.list({
      prefix: REMINDER_PREFIX,
      limit: 100,
      after: lastKey
    });
  }
};

const onLoad = async (ctx) => {
  ctx.ui.enable();

  tickTimer = setInterval(() => {
    runDueReminders(ctx).catch((error) => {
      ctx.logger.error('reminder tick failed: %s', error);
    });
  }, TICK_MS);

  ctx.commands.register({
    name: 'remind',
    description: 'Ping yourself in this channel after a delay (minutes)',
    args: [
      { name: 'minutes', type: 'number', required: true },
      { name: 'message', type: 'string', required: true }
    ],
    requires: 'SEND_MESSAGES',
    async executes(invoker, args) {
      const channelId = invoker.channelId;

      if (!channelId) {
        throw new Error('Open a channel before setting a reminder');
      }

      const minutes = parseDelayMinutes(args.minutes);
      const fireAt = Date.now() + minutes * 60 * 1000;
      const id = crypto.randomUUID();
      const reminder = {
        id,
        userId: invoker.userId,
        channelId,
        content: args.message.trim(),
        fireAt,
        isSchedule: false
      };

      await ctx.storage.set(reminderKey(id), reminder);

      return {
        message: `Reminder set for ${formatWhen(fireAt)} (${minutes} min)`
      };
    }
  });

  ctx.commands.register({
    name: 'schedule',
    description: 'Post a message in this channel later (minutes)',
    args: [
      { name: 'minutes', type: 'number', required: true },
      { name: 'content', type: 'string', required: true }
    ],
    requires: 'SEND_MESSAGES',
    async executes(invoker, args) {
      const channelId = invoker.channelId;

      if (!channelId) {
        throw new Error('Open a channel before scheduling a message');
      }

      const minutes = parseDelayMinutes(args.minutes);
      const fireAt = Date.now() + minutes * 60 * 1000;
      const id = crypto.randomUUID();
      const content = args.content.trim();

      if (!content) {
        throw new Error('Message content cannot be empty');
      }

      const reminder = {
        id,
        userId: invoker.userId,
        channelId,
        content: `<p>${content}</p>`,
        fireAt,
        isSchedule: true
      };

      await ctx.storage.set(reminderKey(id), reminder);

      return {
        message: `Message scheduled for ${formatWhen(fireAt)} (${minutes} min)`
      };
    }
  });

  ctx.commands.register({
    name: 'reminders',
    description: 'List your pending reminders',
    ephemeral: true,
    async executes(invoker) {
      const rows = await ctx.storage.list({ prefix: REMINDER_PREFIX, limit: 100 });
      const mine = rows
        .map((row) => row.value)
        .filter((row) => row?.userId === invoker.userId)
        .sort((a, b) => a.fireAt - b.fireAt);

      if (mine.length === 0) {
        return { message: 'No pending reminders.' };
      }

      const lines = mine.map((row) => {
        const kind = row.isSchedule ? 'schedule' : 'remind';

        return `${kind} #${row.channelId} at ${formatWhen(row.fireAt)}: ${row.content.replace(/<[^>]+>/g, '').slice(0, 80)}`;
      });

      return { message: lines.join('\n') };
    }
  });
};

const onUnload = () => {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = undefined;
  }
};

export { onLoad, onUnload };
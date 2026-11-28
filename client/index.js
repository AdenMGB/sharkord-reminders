const React = window.__SHARKORD_REACT__;
const { hooks } = window.__SHARKORD_STORE__;

const ReminderBootstrap = () => {
  const notify = hooks.useNotify();

  hooks.usePush((data) => {
    if (!data || data.type !== 'reminder-fired') return;

    notify({
      title: 'Reminder',
      body: 'Your scheduled message was posted.',
      data
    });
  });

  return null;
};

export const components = {
  topbar_right: [ReminderBootstrap]
};
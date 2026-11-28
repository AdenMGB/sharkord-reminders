# sharkord-reminders

Scheduled messages and reminders for [Sharkord](https://github.com/Sharkord/sharkord) using plugin SDK v2.

## Features

- `/remind` for a personal reminder delivered in channel context.
- `/schedule` posts a message to a channel after a delay.
- `/reminders` lists pending reminders for the caller.

Reminders run on a 30 second in-process tick. Suitable for small servers, not high volume scheduling.

## Install

Copy this folder into your server data `plugins` directory (or symlink it), enable the plugin in **Server settings → Plugins**, and restart the server.

## License

MIT
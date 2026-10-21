#!/bin/sh

# Change the user/group of /app/data to match the application user.
chown -R node:node /app/data

# Execute the command as the application user.
exec gosu node "$@"

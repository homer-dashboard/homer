#!/bin/sh

# Default assets & example configuration installation
if [ -d "/www/assets/config.yml" ]; then
    echo "/www/assets/config.yml is a directory: Docker creates one when a mounted file is missing on the host."
    echo "Create config.yml on the host, remove the directory, then restart the container."
elif [ "${INIT_ASSETS}" = "1" ] && [ ! -f "/www/assets/config.yml" ]; then
    echo "No configuration found, installing default config & assets"
    if probe=$(mktemp /www/assets/.write-test.XXXXXX 2>/dev/null); then
        rm -f "${probe}"
        while true; do echo n; done | cp -Ri /www/default-assets/* /www/assets/
        yes n | cp -i /www/default-assets/config.yml.dist /www/assets/config.yml
    else
        echo "Assets directory not writable, skipping default config install."
        echo "/www/assets is owned by $(stat -c %u:%g /www/assets) and Homer runs as $(id -u):$(id -g). Make the directory writable for that user and check it is not mounted read-only (Docker creates a missing host directory as root), run the container with the user option set to its owner, or skip default assets install by setting the INIT_ASSETS env var to 0."
    fi
fi

echo "Starting webserver"
exec 3>&1
exec lighttpd -D -f /lighttpd.conf

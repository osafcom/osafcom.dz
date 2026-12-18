#!/usr/bin/env bash
# Build the store on this computer, send it to the server and publish the website.
# The server never compiles anything.
#
# Warning: unpacking and starting the image is heavy on disk and memory. On a small server shared
# with other apps it can make them time out: run it off-peak and watch them, or use a bigger server.
#
#   store/deploy/ship.sh <ssh-host> <remote-dir>
#
# <remote-dir>/store holds docker-compose.yml and .env (first deploy: ../README.md).
# <remote-dir>/site is the public website, served by the proxy.
set -euo pipefail
host=${1:?usage: ship.sh <ssh-host> <remote-dir>}
dir=${2:?usage: ship.sh <ssh-host> <remote-dir>}
root=$(cd "$(dirname "$0")/../.." && pwd)

docker build --platform linux/amd64 -t osafcom-store "$root/store"
docker save osafcom-store | gzip | ssh "$host" 'gunzip | sudo docker load'
scp -q "$root/store/deploy/docker-compose.yml" "$host:$dir/store/docker-compose.yml"
ssh "$host" "cd '$dir/store' && sudo docker compose up -d --no-build --wait"
# contact.php and .htaccess are for PHP/Apache hosts only.
rsync -rlptz --delete --exclude .htaccess --exclude contact.php "$root/website/site/" "$host:$dir/site/"

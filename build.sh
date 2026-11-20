#!/bin/bash

# If DEBUG env var is set to "true" then set -x to enable debug mode
if [ "$DEBUG" == "true" ]; then
	set -x
	EDIFICE_CLI_DEBUG_OPTION="--debug"
else
	EDIFICE_CLI_DEBUG_OPTION=""
fi

init() {
  me=`id -u`:`id -g`
  echo "DEFAULT_DOCKER_USER=$me" > .env

  # If CLI_VERSION is empty set to latest
  if [ -z "$CLI_VERSION" ]; then
    CLI_VERSION="latest"
  fi
  # Create a build.compose.yaml file from following template
  cat <<EOF > build.compose.yaml
services:
  edifice-cli:
    image: opendigitaleducation/edifice-cli:$CLI_VERSION
    user: "$DEFAULT_DOCKER_USER"
EOF
  # Copy /root/edifice from edifice-cli container to host machine
  docker compose -f build.compose.yaml create edifice-cli
  docker compose -f build.compose.yaml cp edifice-cli:/root/edifice ./edifice
  docker compose -f build.compose.yaml rm -fsv edifice-cli
  rm -f build.compose.yaml
  chmod +x edifice
  ./edifice version $EDIFICE_CLI_DEBUG_OPTION
}

# Without arguments, run the full local build
if [ "$#" -eq 0 ]; then
  set -e

  # Frontend
  cd frontend
  ./build.sh --no-docker clean init build
  cd ..

  # Copy the frontend dist into the backend resources
  cd backend
  mkdir -p ./src/main/resources/public ./src/main/resources/view
  find ./src/main/resources/public/ -maxdepth 1 -type f -exec rm -f {} +
  cp -R ../frontend/dist/* ./src/main/resources/
  rm -f ./src/main/resources/package.json
  mv ./src/main/resources/*.html ./src/main/resources/view

  # Backend
  ./build.sh clean install

  rm -rf ../frontend/dist
  exit 0
fi

if [ ! -e .env ]; then
  init
fi

# init prepares the edifice CLI at the root; every other step belongs to the backend build
for param in "$@"
do
  case $param in
    init)
      init
      ;;
    *)
      (cd backend && ./build.sh "$param")
      ;;
  esac
  if [ ! $? -eq 0 ]; then
    exit 1
  fi
done

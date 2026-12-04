#!/bin/bash

# Options
NO_DOCKER=""
for i in "$@"
do
case $i in
  --no-docker*)
  NO_DOCKER="true"
  ;;
  *)
  ;;
esac
done

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <clean|init|test|build|linkDependencies|cleanDependencies>"
  echo "Example: $0 clean"
  echo "Example: $0 init"
  echo "Example: $0 test"
  echo "Example: $0 build"
  exit 1
fi

if [ -z ${USER_UID:+x} ]
then
  export USER_UID=1000
  export GROUP_GID=1000
fi

clean () {
  rm -rf node_modules
  rm -rf dist
  rm -rf build
  rm -rf .pnpm-store
  rm -f pnpm-lock.yaml
}

init() {
  if [ "$NO_DOCKER" = "true" ] ; then
    pnpm install
  else
    docker-compose run --rm -u "$USER_UID:$GROUP_GID" node sh -c "pnpm install"
  fi
}

# Unit tests with their 100% coverage thresholds, then the integration tests.
test () {
  if [ "$NO_DOCKER" = "true" ] ; then
    pnpm test:unit:coverage && pnpm test:integration
  else
    docker-compose run --rm -u "$USER_UID:$GROUP_GID" node sh -c "pnpm test:unit:coverage && pnpm test:integration"
  fi
  status=$?
  if [ $status != 0 ];
  then
    exit $status
  fi
}

build () {
  if [ "$NO_DOCKER" = "true" ] ; then
    pnpm run build
  else
    docker-compose run --rm -u "$USER_UID:$GROUP_GID" node sh -c "pnpm build"
  fi
  status=$?
  if [ $status != 0 ];
  then
    exit $status
  fi
}

linkDependencies () {
  if [ ! -d "$PWD/../../edifice-frontend-framework/packages" ]; then
    echo "Directory edifice-frontend-framework/packages does not exist."
    exit 1
  else
    echo "Directory edifice-frontend-framework/packages exists."
  fi

  DEPENDENCIES=$(sed -n '/"dependencies": {/,/}/p' package.json | sed -n 's/ *"@edifice\.io\/\([^"]*\)":.*/\1/p')

  for dep in $DEPENDENCIES; do
    package_path="$PWD/../../edifice-frontend-framework/packages/$dep"

    if [ -d "$package_path" ]; then
      echo "Linking package: $dep"
      (cd "$package_path" && pnpm link --global)
    else
      echo "Package $dep not found in edifice-frontend-framework."
    fi
  done

  echo "Linking packages in the current application..."
  for dep in $DEPENDENCIES; do
    pnpm link --global "@edifice.io/$dep"
  done

  echo "All specified packages have been linked successfully."
}

cleanDependencies() {
  rm -rf node_modules && rm -f pnpm-lock.yaml && pnpm install
}

for param in "$@"
do
  case $param in
    clean)
      clean
      ;;
    init)
      init
      ;;
    test)
      test
      ;;
    build)
      build
      ;;
    linkDependencies)
      linkDependencies
      ;;
    cleanDependencies)
      cleanDependencies
      ;;
    --no-docker*)
      ;;
    *)
      echo "Invalid argument : $param"
  esac
  if [ ! $? -eq 0 ]; then
    exit 1
  fi
done

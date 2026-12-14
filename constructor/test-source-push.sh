#!/bin/sh
# Exercita o hook real com um Git simulado; nenhum ref ou remoto é alterado.
set -eu
hook=$(dirname "$0")/../.githooks/post-commit
source_url=https://github.com/Axiotrel/revezorai.git
consumer_url=https://github.com/example/consumer.git
git() {
  case "$*" in
    "symbolic-ref --quiet --short HEAD") echo main ;;
    "config --get branch.main.remote") echo upstream ;;
    "remote get-url --all upstream") printf '%s\n' "$fetch_url" ;;
    "remote get-url --push --all upstream") printf '%s\n' "$push_url" ;;
    "config --local --get localworker.installRoot") [ -n "$target_setting" ] || return 1; echo "$target_setting" ;;
    "push -u upstream HEAD:refs/heads/main") [ "${push_exit:-0}" = 0 ] || return 1; echo PUSH ;;
    *) return 99 ;;
  esac
}
target_setting=''
node() {
  test "$#" = 4 && test "$1" = scripts/check-package.mjs && test "$2" = --destinations && test "$3" = "$source_url" && test "$4" = "$source_url"
}
powershell.exe() {
  test "$*" = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File scripts/install-in-use.ps1 -WorkerHome $target_setting"
  [ "$installer_exit" = 0 ] || return "$installer_exit"
  echo INSTALL
}
installer_exit=0
fetch_url=$source_url
push_url=$source_url
test "$( . "$hook" )" = PUSH
reject() {
  if output=$( . "$hook" 2>/dev/null ); then exit 1; fi
  test -z "$output"
}
target_setting='C:/worker teste'
test "$( . "$hook" )" = "PUSH
INSTALL"
installer_exit=1
if output=$( . "$hook" ); then exit 1; fi
test "$output" = PUSH
installer_exit=0
push_exit=1
reject
push_exit=0
target_setting=''
push_url=$consumer_url
reject
push_url="$source_url
$consumer_url"
reject
push_url=$source_url
fetch_url=$consumer_url
reject
echo SOURCE_PUSH_TEST_OK

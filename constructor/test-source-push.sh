#!/bin/sh
# Exercita o hook real com um Git simulado; nenhum ref ou remoto é alterado.
set -eu
hook=$(dirname "$0")/../.githooks/post-commit
source_url=https://github.com/JeanCarloEM/gpt-localworker.git
consumer_url=https://github.com/example/consumer.git
git() {
  case "$*" in
    "symbolic-ref --quiet --short HEAD") echo main ;;
    "config --get branch.main.remote") echo upstream ;;
    "remote get-url --all upstream") printf '%s\n' "$fetch_url" ;;
    "remote get-url --push --all upstream") printf '%s\n' "$push_url" ;;
    "push -u upstream HEAD:refs/heads/main") echo PUSH ;;
    *) return 99 ;;
  esac
}
fetch_url=$source_url
push_url=$source_url
test "$( . "$hook" )" = PUSH
reject() {
  if output=$( . "$hook" 2>/dev/null ); then exit 1; fi
  test -z "$output"
}
push_url=$consumer_url
reject
push_url="$source_url
$consumer_url"
reject
push_url=$source_url
fetch_url=$consumer_url
reject
echo SOURCE_PUSH_TEST_OK

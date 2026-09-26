#!/bin/sh
cd /tmp/bench
run() { # name clients seconds
  pgbench -U twincam -n -c 4 -j 2 -T 3 -f $1.sql flashcard_bench >/dev/null 2>&1  # warm-up
  out=$(pgbench -U twincam -n -c $2 -j 2 -T $3 -f $1.sql flashcard_bench 2>&1)
  tps=$(echo "$out" | sed -n 's/^tps = \([0-9.]*\).*/\1/p')
  lat=$(echo "$out" | sed -n 's/^latency average = \([0-9.]*\) ms/\1/p')
  echo "$1 clients=$2 tps=$tps lat_ms=$lat"
}
for s in q1_list_inline q1_list_plain q1_scan_inline q1_scan_plain q2_study_d1 q2_study_d2 q2_study_d3 q3_lookup q4_create_only q4_create_outbox; do run $s 4 20; done
psql -U twincam -d flashcard_bench -qAt -c "truncate analysis_jobs" -c "insert into analysis_jobs (flashcard_id, organization_id) select 'f' || i, 'o' || (i % 100) from generate_series(1, 600000) i" -c "vacuum analyze analysis_jobs"
for c in 1 4 8; do run q5_claim $c 15; done
psql -U twincam -d flashcard_bench -qAtc "select count(*) filter (where status='done') done_jobs, count(*) filter (where status='done' and attempts > 1) double_claimed from analysis_jobs"

begin;
with next as (
  select id from analysis_jobs
  where status = 'pending' and run_after <= now()
  order by run_after, id for update skip locked limit 10
)
update analysis_jobs j set status = 'done', locked_at = now(), attempts = attempts + 1
from next where j.id = next.id;
commit;

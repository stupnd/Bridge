-- Two-glove recording sessions. `hand` stays the dominant hand (its glove fills
-- each frame's raw/pct/imu); a two-hand session also stores the other glove's
-- calibration here, and each frame carries that glove's values under "other".
alter table public.recording_sessions
  add column other_calibration_open integer[]
    check (other_calibration_open is null or cardinality(other_calibration_open) = 5),
  add column other_calibration_closed integer[]
    check (other_calibration_closed is null or cardinality(other_calibration_closed) = 5),
  add constraint other_calibration_both_or_neither
    check ((other_calibration_open is null) = (other_calibration_closed is null));

comment on column public.recording_sessions.hand is 'Dominant hand (L/R). Two-hand sessions have other_calibration_* set.';

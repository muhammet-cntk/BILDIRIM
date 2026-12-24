-- Advanced popup settings: quiet hours, keyword & lookback filters, loop pool, city toggle, order template

ALTER TABLE public.notification_settings
  ADD COLUMN IF NOT EXISTS quiet_hours_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quiet_hours_start TEXT NOT NULL DEFAULT '23:00'
    CHECK (quiet_hours_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  ADD COLUMN IF NOT EXISTS quiet_hours_end TEXT NOT NULL DEFAULT '08:00'
    CHECK (quiet_hours_end ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  ADD COLUMN IF NOT EXISTS keyword_filter TEXT NOT NULL DEFAULT ''
    CHECK (char_length(keyword_filter) <= 200),
  ADD COLUMN IF NOT EXISTS order_lookback_days INTEGER NOT NULL DEFAULT 30
    CHECK (order_lookback_days IN (7, 30, 90)),
  ADD COLUMN IF NOT EXISTS loop_notifications BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS show_city BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS order_template TEXT NOT NULL DEFAULT '{customerName} az önce sipariş verdi'
    CHECK (char_length(trim(order_template)) BETWEEN 3 AND 160);

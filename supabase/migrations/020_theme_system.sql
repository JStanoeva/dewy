-- Appearance (7.1b): the theme can also follow the phone's dark mode; 'auto' stays the stored name for Dewy's clock colours.
alter table public.profiles
  drop constraint profiles_theme_check,
  add constraint profiles_theme_check
    check (theme in ('auto', 'light', 'dark', 'system'));

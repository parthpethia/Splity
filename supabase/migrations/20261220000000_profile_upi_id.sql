-- Add optional UPI ID (VPA) to user profiles for settlement QR codes & copy-to-pay
alter table public.profiles
  add column if not exists upi_id text;

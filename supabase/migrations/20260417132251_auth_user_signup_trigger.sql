-- Trigger to auto-provision an account and profile when an auth.user signs up

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  new_account_id uuid;
  handle text;
  new_slug text;
BEGIN
  -- Extract prefix from email (e.g., "saksham" from "saksham@example.com")
  handle := split_part(NEW.email, '@', 1);
  -- Generate a unique slug to ensure no collisions
  new_slug := handle || '-' || substring(NEW.id::text from 1 for 6);

  -- 1. Create the tenant Account
  INSERT INTO public.accounts (name, slug)
  VALUES (handle, new_slug)
  RETURNING id INTO new_account_id;

  -- 2. Link the user to the newly created Account via Profiles table
  -- Note: The profile sync trigger we currently have updates email on 'update', 
  -- but we need to insert the initial profile here.
  INSERT INTO public.profiles (id, account_id, email, full_name)
  VALUES (NEW.id, new_account_id, NEW.email, handle);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

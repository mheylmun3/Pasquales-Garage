// The existing shared Supabase project. This is a browser publishable key, NOT a service-role key.
const SUPABASE_URL = "https://lwxsglsmyleuctqxgjvf.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_eWXhP-QZsIPMFZPE1XzWSA_YbZvib3I";
const KITCHEN_ID = "pasquale";
const OTHER_KITCHEN_NAME = "Gab";
// Keep this true for safe offline testing. Set false only when intentionally testing the migrated live backend.
const PREVIEW_ON_LOCALHOST = true;
const IS_LOCAL_PREVIEW = PREVIEW_ON_LOCALHOST && ["localhost","127.0.0.1","::1","[::1]",""].includes(location.hostname);

window.ELORA_SUPABASE = {
  url: "https://ywqwlhlsebtxfrmqcqah.supabase.co",
  anonKey: "sb_publishable_1p-l3k29xm74j9lbctcJfA_Jai6Twuc"
};

window.getEloraSupabase = function getEloraSupabase() {
  if (!window.supabase || !window.ELORA_SUPABASE) return null;
  if (!window.ELORA_SUPABASE.url || !window.ELORA_SUPABASE.anonKey || window.ELORA_SUPABASE.url.includes("YOUR-PROJECT-REF")) {
    return null;
  }
  if (!window.__eloraSupabaseClient) {
    window.__eloraSupabaseClient = window.supabase.createClient(
      window.ELORA_SUPABASE.url,
      window.ELORA_SUPABASE.anonKey
    );
  }
  return window.__eloraSupabaseClient;
};
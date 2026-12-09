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
window.eloraRowToLook = function eloraRowToLook(row) {
  const resolveAsset = pathOrUrl => {
    if (!pathOrUrl) return "";
    if (/^https?:\/\//i.test(pathOrUrl) || pathOrUrl.startsWith("/")) return pathOrUrl;
    const clean = pathOrUrl.replace(/^images\/lookbook\//i, "");
    return `images/lookbook/${clean}`;
  };
  const fig = resolveAsset(row.figure_path);
  const det = resolveAsset(row.detail_path || row.figure_path);
  return {
    id: row.slug,
    figure: fig,
    w: Number(row.width) || 800,
    h: Number(row.height) || 1000,
    alt: row.alt || row.product_name || row.slug,
    caption: row.caption || row.product_name || "",
    product: {
      id: Number(row.product_id) || 0,
      name: row.product_name || "",
      price: Number(row.price) || 0,
      image: fig
    },
    detail: {
      image: det,
      alt: row.detail_alt || `Close-up of ${row.product_name || row.slug}.`,
      label: "Detail",
      text: row.detail_text || ""
    }
  };
};

window.loadEloraStorefrontLooks = async function loadEloraStorefrontLooks() {
  const sb = window.getEloraSupabase();
  if (!sb) return window.ELORA_LOOKS || [];
  const { data, error } = await sb
    .from("looks")
    .select("slug, position, caption, alt, figure_path, width, height, product_id, product_name, price, detail_path, detail_alt, detail_text")
    .order("position", { ascending: true });

  if (!error && Array.isArray(data) && data.length) {
    window.ELORA_LOOKS = data.map(window.eloraRowToLook);
    window.dispatchEvent(new CustomEvent("elora:looksUpdated", { detail: window.ELORA_LOOKS }));
  }
  return window.ELORA_LOOKS || [];
};
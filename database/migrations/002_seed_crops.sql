-- =====================================================================
-- AgriSmart AI — 002 seed: the 15 initial crop categories.
-- Reference data only (names). Agronomic detail and diseases are added
-- in Phase 6 from cited sources (ICAR, state agricultural universities).
-- =====================================================================
insert into public.crops (slug, name_en, name_hi, name_te, scientific_name) values
  ('rice',       'Rice / Paddy', 'धान',       'వరి',          'Oryza sativa'),
  ('tomato',     'Tomato',       'टमाटर',     'టమాటా',        'Solanum lycopersicum'),
  ('chilli',     'Chilli',       'मिर्च',      'మిరప',         'Capsicum annuum'),
  ('cotton',     'Cotton',       'कपास',      'పత్తి',         'Gossypium hirsutum'),
  ('papaya',     'Papaya',       'पपीता',      'బొప్పాయి',      'Carica papaya'),
  ('mango',      'Mango',        'आम',        'మామిడి',        'Mangifera indica'),
  ('banana',     'Banana',       'केला',       'అరటి',         'Musa spp.'),
  ('potato',     'Potato',       'आलू',       'బంగాళాదుంప',   'Solanum tuberosum'),
  ('wheat',      'Wheat',        'गेहूँ',       'గోధుమ',        'Triticum aestivum'),
  ('maize',      'Maize',        'मक्का',      'మొక్కజొన్న',    'Zea mays'),
  ('groundnut',  'Groundnut',    'मूंगफली',    'వేరుశనగ',      'Arachis hypogaea'),
  ('sugarcane',  'Sugarcane',    'गन्ना',      'చెరకు',        'Saccharum officinarum'),
  ('soybean',    'Soybean',      'सोयाबीन',    'సోయాబీన్',     'Glycine max'),
  ('grapes',     'Grapes',       'अंगूर',      'ద్రాక్ష',        'Vitis vinifera'),
  ('onion',      'Onion',        'प्याज',      'ఉల్లిపాయ',      'Allium cepa')
on conflict (slug) do nothing;

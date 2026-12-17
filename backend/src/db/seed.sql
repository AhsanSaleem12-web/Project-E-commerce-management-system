-- =============================================================
-- LA VER'nO — sample data
-- =============================================================

INSERT INTO CATEGORY (CATEGORY_ID, CAT_NAME, CAT_DESC, CAT_SLUG, CAT_ACTIVE) VALUES
(1, 'Watches',   'Detailed mechanical dials, brushed metallic cases, and leather straps resting in shadow and quiet light.', 'watches', 1),
(2, 'Ties',      'Tactile silk textures spanning deep forest emerald, warm cedar brown, and rich crimson grenadine.', 'ties', 1),
(3, 'Cufflinks', 'Precision metalwork uniting octagonal black onyx, frosted rhodium geometry, and deep crimson garnet stones.', 'cufflinks', 1),
(4, 'Perfumes',  'Faceted crystal flacons composed around botanical emerald depths, crimson ember resins, and frosted stillness.', 'perfumes', 1);

INSERT INTO PRODUCT (PRODUCT_ID, PROD_NAME, PROD_SKU, PROD_DESC, PROD_PRICE, PROD_STATUS, CATEGORY_ID) VALUES
(1,  'OBSIDIAN — Automatic Watch',            'LV-WAT-001', 'Minimalist automatic timepiece with black sunburst dial, slim champagne indices, dark gunmetal casing, and matte leather strap.', 185000, 'active', 1),
(2,  'NOCTURNE — Open-Balance Timepiece',     'LV-WAT-002', 'Rose-gold finished 41mm exhibition timepiece revealing rhythmic open balance architecture over grained anthracite dial work.', 485000, 'active', 1),
(3,  'CEDAR RESERVE — Tobacco Dress Watch',   'LV-WAT-003', 'Warm bronze-gold cased timepiece set with a fumé espresso brown dial and grained saddle strap against aged cedarwood tones.', 245000, 'active', 1),
(4,  'FROSTLINE — Brushed Steel Automatic',   'LV-WAT-004', 'Cool brushed steel dress sport watch with an icy silver-grey radial dial resting on dark frosted slate glass.', 165000, 'active', 1),
(5,  'SNOWFALL — Minimalist Ivory Watch',     'LV-WAT-005', 'Minimalist champagne-gold dress timepiece pairing a matte porcelain-white dial with a soft cream leather strap.', 155000, 'active', 1),
(6,  'EMERALD VEIL — Signature Perfume',      'LV-PRF-001', 'Sculpted faceted emerald crystal flacon crowned with brushed antique brass, opening with green fig leaf, cypress mist, and cool vetiver.', 48500, 'active', 4),
(7,  'CRIMSON EMBER — Signature Parfum',      'LV-PRF-002', 'Dramatic ruby-red sculpted crystal bottle blending glowing saffron threads, warm amber resin, burnt cinnamon bark, and smoked wood.', 52000, 'active', 4),
(8,  'CEDAR & AMBER — Extrait de Parfum',     'LV-PRF-003', 'Rich amber-toned parfum inspired by dark wooden boxes, weathered leather armchairs, warm tonka resin, and charred Atlas cedarwood.', 44000, 'active', 4),
(9,  'OBSIDIAN NOCTURNE — Extrait',           'LV-PRF-004', 'Architectural cylindrical dark crystal bottle encapsulating cracked black pepper, mineral charcoal accord, and dark iris.', 42000, 'active', 4),
(10, 'SNOWFALL IVORY — Eau de Parfum',        'LV-PRF-005', 'Clear minimalist crystal flacon topped with a smooth matte ivory dome cap, releasing cool bergamot skin and white iris.', 39500, 'active', 4),
(11, 'SYLVAN VINE — Concentrated Oil Sample', 'LV-PRF-006', 'Pure botanical essence pipette vial prepared for an upcoming release.', 28000, 'draft', 4),
(12, 'EMERALD SATIN — 7-Fold Silk Tie',       'LV-TIE-001', 'Rolled deep emerald jacquard silk necktie woven with botanical arabesque shimmer, framed to emerge smoothly from charcoal tailoring.', 16500, 'active', 2),
(13, 'CEDAR NOIR — Textured Silk Tie',        'LV-TIE-002', 'Rich dark espresso-brown woven paisley tie tailored in tonal tobacco and bronze threads for effortless pairing beside ivory shirts.', 14500, 'active', 2),
(14, 'CRIMSON SOVEREIGN — Grenadine Tie',     'LV-TIE-003', 'Rich deep ruby-crimson grenadine silk tie lending bold yet disciplined color contrast against midnight navy and dark charcoal tailoring.', 15800, 'active', 2),
(15, 'OBSIDIAN DOT — Charcoal Silk Tie',      'LV-TIE-004', 'Dark obsidian-slate silk tie punctuated by restrained pin-dot ivory weave for razor-clean monochrome business and evening wear.', 12800, 'active', 2),
(16, 'SNOWFALL SILVER — Silk Ceremonial Tie', 'LV-TIE-005', 'Pale platinum and snow-ivory ceremonial necktie prepared for an upcoming release.', 13500, 'draft', 2),
(17, 'OBSIDIAN SEAL — Onyx & Gold Cufflinks', 'LV-CUF-001', 'Bevelled black onyx octagonal cabochons mounted cleanly inside stepped champagne-gold frames with swiveling whale-back clasps.', 34500, 'active', 3),
(18, 'FROSTLINE — Geometric Silver Cufflinks','LV-CUF-002', 'Angular brushed rhodium-silver square cufflinks combining satin frosted center plates with razor-sharp polished bevels.', 29500, 'active', 3),
(19, 'EMBER FORGE — Ruby & Gold Cufflinks',   'LV-CUF-003', 'Rectangular emerald-cut deep ruby stone cufflinks recessed in wide brushed antique-gold metal collars on dark walnut.', 36000, 'active', 3),
-- demo products below have no photo of their own; the storefront shows a reused placeholder photo
(20, 'MERIDIAN — GMT Travel Watch',           'LV-WAT-006', 'Dual time-zone automatic with a slate dial and 24-hour bezel, built for the frequent traveller.', 210000, 'active', 1),
(21, 'ATELIER — Chronograph in Steel',        'LV-WAT-007', 'Three-register chronograph with a brushed steel case and black alligator-effect strap.', 275000, 'active', 1),
(22, 'OUD NOIR — Extrait de Parfum',          'LV-PRF-007', 'Smoky agarwood, saffron and dark rose layered over a warm leather base.', 56000, 'active', 4),
(23, 'VETIVER BLANC — Eau de Toilette',       'LV-PRF-008', 'Crisp Haitian vetiver brightened with grapefruit and white pepper.', 32000, 'active', 4),
(24, 'NAVY GRENADINE — Silk Tie',             'LV-TIE-006', 'Classic deep navy grenadine weave, hand-rolled edges, seven-fold construction.', 14000, 'active', 2),
(25, 'PAISLEY BORDEAUX — Silk Tie',           'LV-TIE-007', 'Bordeaux silk with a fine tonal paisley print for evening tailoring.', 15200, 'active', 2),
(26, 'MOTHER OF PEARL — Silver Cufflinks',    'LV-CUF-004', 'Round mother-of-pearl inlays set in polished sterling silver.', 31000, 'active', 3),
(27, 'LAPIS — Gold Vermeil Cufflinks',        'LV-CUF-005', 'Oval lapis lazuli stones framed in gold vermeil with a chain link back.', 38500, 'active', 3);

INSERT INTO WAREHOUSE (WAREHOUSE_ID, WH_NAME, WH_CITY, WH_PHONE, WH_CAPACITY, WH_MANAGER) VALUES
(1, 'Clifton Vault',     'Karachi', '+92 21 3587 9000', 500, 'Tariq Al-Mansoor'),
(2, 'Gulberg Depot',     'Lahore',  '+92 42 3575 1200', 300, 'Ayesha Qureshi');

INSERT INTO INVENTORY (WAREHOUSE_ID, PRODUCT_ID, INV_QTY, INV_REORDER_LVL, INV_BIN, INV_LAST_COUNT) VALUES
(1, 1, 5, 3, 'A-01', '2026-12-01'), (2, 1, 2, 2, 'L-01', '2026-12-01'),
(1, 2, 3, 2, 'A-02', '2026-12-01'),
(1, 3, 3, 2, 'A-03', '2026-12-01'), (2, 3, 2, 2, 'L-03', '2026-12-01'),
(1, 4, 9, 3, 'A-04', '2026-12-01'),
(1, 5, 6, 3, 'A-05', '2026-12-01'),
(1, 6, 8, 4, 'B-01', '2026-12-01'), (2, 6, 6, 4, 'L-06', '2026-12-01'),
(1, 7, 9, 4, 'B-02', '2026-12-01'),
(1, 8, 11, 4, 'B-03', '2026-12-01'),
(1, 9, 10, 4, 'B-04', '2026-12-01'), (2, 9, 6, 4, 'L-09', '2026-12-01'),
(1, 10, 12, 4, 'B-05', '2026-12-01'),
(1, 11, 6, 2, 'B-06', '2026-12-01'),
(1, 12, 15, 5, 'C-01', '2026-12-01'),
(1, 13, 10, 5, 'C-02', '2026-12-01'), (2, 13, 8, 5, 'L-13', '2026-12-01'),
(1, 14, 10, 5, 'C-03', '2026-12-01'),
(1, 15, 22, 5, 'C-04', '2026-12-01'),
(1, 16, 8, 3, 'C-05', '2026-12-01'),
(1, 17, 9, 3, 'D-01', '2026-12-01'),
(1, 18, 11, 3, 'D-02', '2026-12-01'),
(1, 19, 2, 3, 'D-03', '2026-12-01'), (2, 19, 3, 2, 'L-19', '2026-12-01'),
(1, 20, 4, 2, 'A-06', '2026-12-01'), (2, 20, 2, 2, 'L-20', '2026-12-01'),
(1, 21, 3, 2, 'A-07', '2026-12-01'),
(1, 22, 10, 4, 'B-07', '2026-12-01'), (2, 22, 5, 3, 'L-22', '2026-12-01'),
(1, 23, 14, 4, 'B-08', '2026-12-01'),
(1, 24, 18, 5, 'C-06', '2026-12-01'),
(1, 25, 12, 5, 'C-07', '2026-12-01'), (2, 25, 6, 3, 'L-25', '2026-12-01'),
(1, 26, 8, 3, 'D-04', '2026-12-01'),
(1, 27, 6, 3, 'D-05', '2026-12-01');

INSERT INTO SUPPLIER (SUPPLIER_ID, SUP_NAME, SUP_CONTACT, SUP_EMAIL, SUP_PHONE, SUP_COUNTRY) VALUES
(1, 'Jura Horlogerie SA',     'Luc Bernard',   'orders@jura-horlogerie.ch', '+41 32 555 0101', 'Switzerland'),
(2, 'Como Seta Tessitura',    'Giulia Ferri',  'sales@comoseta.it',         '+39 031 555 220', 'Italy'),
(3, 'Grasse Essences',        'Marc Olivier',  'contact@grasse-ess.fr',     '+33 4 93 55 0110', 'France'),
(4, 'Lahore Metalcraft',      'Imran Siddiqui','info@lahoremetal.pk',       '+92 42 3555 8890', 'Pakistan');

INSERT INTO PRODUCT_SUPPLIER (PRODUCT_ID, SUPPLIER_ID, PS_COST, PS_LEAD_DAYS, PS_MIN_ORDER, PS_PREFERRED) VALUES
(1, 1, 110000, 45, 5, 1), (2, 1, 300000, 60, 2, 1), (3, 1, 150000, 45, 3, 1),
(4, 1, 95000, 45, 5, 1),  (5, 1, 90000, 45, 5, 1),
(6, 3, 18000, 30, 20, 1), (7, 3, 20000, 30, 20, 1), (8, 3, 17000, 30, 20, 1),
(9, 3, 16000, 30, 20, 1), (10, 3, 15000, 30, 20, 1), (11, 3, 9000, 30, 30, 1),
(12, 2, 6000, 21, 25, 1), (13, 2, 5500, 21, 25, 1), (14, 2, 6000, 21, 25, 1),
(15, 2, 4800, 21, 25, 1), (16, 2, 5000, 21, 25, 1),
(17, 4, 14000, 14, 10, 1), (18, 4, 12000, 14, 10, 1), (19, 4, 15000, 14, 10, 1),
(17, 1, 16500, 40, 10, 0),
(20, 1, 125000, 45, 3, 1), (21, 1, 165000, 50, 2, 1),
(22, 3, 21000, 30, 20, 1), (23, 3, 11500, 30, 20, 1),
(24, 2, 5200, 21, 25, 1), (25, 2, 5800, 21, 25, 1),
(26, 4, 12500, 14, 10, 1), (27, 4, 16000, 14, 10, 1);

-- Demo customers (accounts only). Orders, payments, shipments, carts and
-- reviews are created by `npm run db:demo`, which drives the real API so every
-- table is filled by the same code a shopper uses.
INSERT INTO CUSTOMER (CUSTOMER_ID, CUST_FNAME, CUST_LNAME, CUST_EMAIL, CUST_PHONE, CUST_JOIN_DATE) VALUES
(1, 'Sikandar', 'Khan',    'sikandar.khan@privatemail.pk', '+92 300 821 4455', '2026-03-12'),
(2, 'Jahangir', 'Tareen',  'jahangir.tareen@estate.pk',    '+92 321 455 7788', '2026-05-02'),
(3, 'Farooq',   'Afridi',  'afridi.chambers@legal.pk',     '+92 333 512 9900', '2026-08-19'),
(4, 'Ayesha',   'Malik',   'ayesha.malik@demo.pk',         '+92 301 222 3344', '2026-09-03'),
(5, 'Bilal',    'Chaudhry','bilal.chaudhry@demo.pk',       '+92 302 555 6677', '2026-09-21'),
(6, 'Zara',     'Hussain', 'zara.hussain@demo.pk',         '+92 345 111 2299', '2026-10-08'),
(7, 'Omar',     'Sheikh',  'omar.sheikh@demo.pk',          '+92 312 888 4411', '2026-11-02'),
(8, 'Hira',     'Qureshi', 'hira.qureshi@demo.pk',         '+92 333 777 1200', '2026-11-25');

INSERT INTO ADDRESS (ADDRESS_ID, ADDR_LINE1, ADDR_CITY, ADDR_STATE, ADDR_POSTAL, ADDR_TYPE, CUSTOMER_ID) VALUES
(1, '42 Khayaban-e-Shamsheer, DHA Phase V', 'Karachi',    'Sindh',  '75500', 'Shipping', 1),
(2, '18-A Zafar Ali Road, Gulberg V',       'Lahore',     'Punjab', '54000', 'Shipping', 2),
(3, 'House 7, Street 22, F-7/2',            'Islamabad',  'ICT',    '44000', 'Shipping', 3),
(4, '9 Canal View, Johar Town',             'Lahore',     'Punjab', '54782', 'Shipping', 4),
(5, '120 Saddar Road',                      'Rawalpindi', 'Punjab', '46000', 'Shipping', 5),
(6, 'Flat 3B, Clifton Block 2',             'Karachi',    'Sindh',  '75600', 'Shipping', 6),
(7, '55 University Road',                   'Peshawar',   'KP',     '25000', 'Shipping', 7),
(8, '14 Cantt Avenue',                      'Multan',     'Punjab', '60000', 'Shipping', 8),
(9, 'Office 6, Blue Area',                  'Islamabad',  'ICT',    '44000', 'Billing',  3);

INSERT INTO CARRIER (CARRIER_ID, CAR_NAME, CAR_SERVICE, CAR_PHONE, CAR_TRACK_URL, CAR_RATE) VALUES
(1, 'TCS',       'Overnight Insured', '+92 21 111 123 456', 'https://www.tcsexpress.com/track/', 650),
(2, 'Leopards',  'Express',           '+92 21 111 300 786', 'https://www.leopardscourier.com/tracking/', 450),
(3, 'M&P',       'Standard',          '+92 21 111 202 202', 'https://www.mulphilog.com/tracking/', 350);
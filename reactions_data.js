/**
 * reactions_data.js v1.0 — Organic Alchemy Blocks, Recipes & Synthesis Challenges
 * Edit this file like compounds.js to add new reagents, reactions, or diagnostic tests!
 */
(function (global) {
  'use strict';

  const BLOCKS = [
    // Reagents & Diagnostic Lab Tests
    { id:'r_h2',      name:'H₂ Gas',           sub:'Hydrogenation',    cat:'reagent', kind:'reagent', req:['cat'] },
    { id:'r_br2',     name:'Br₂ Water',        sub:'Test / Addition',  cat:'reagent', kind:'test',    req:[] },
    { id:'r_h2o',     name:'H₂O / H⁺',         sub:'Hydration',        cat:'reagent', kind:'reagent', req:['acid'] },
    { id:'r_pcc',     name:'PCC (Mild Ox)',    sub:'1° Alc → Ald',     cat:'reagent', kind:'reagent', req:[] },
    { id:'r_kmno4',   name:'KMnO₄ (Strong Ox)',sub:'Hot Ox / Baeyer',  cat:'reagent', kind:'test',    req:['heat'] },
    { id:'r_h2so4',   name:'H₂SO₄ (Dehydrate)',sub:'Alc → Alkene',     cat:'reagent', kind:'reagent', req:['heat','acid'] },
    { id:'r_hno3',    name:'HNO₃ / H₂SO₄',     sub:'Nitration (–NO₂)', cat:'reagent', kind:'reagent', req:['acid'] },
    { id:'r_cl2',     name:'Cl₂ / FeCl₃',      sub:'Chlorination',     cat:'reagent', kind:'reagent', req:['cat'] },
    { id:'r_nahco3',  name:'NaHCO₃ Test',      sub:'CO₂ Acid Fizz',    cat:'reagent', kind:'test',    req:[] },
    { id:'r_tollens', name:'Tollens’ Test',    sub:'Silver Mirror',    cat:'reagent', kind:'test',    req:[] },
    { id:'r_ac2o',    name:'Acetic Anhydride', sub:'Acetylation',      cat:'reagent', kind:'reagent', req:['acid'] },

    // Hydrocarbons
    { id:'m_ethene',  name:'Ethene',           sub:'CH₂=CH₂ (PE)',     cat:'hydrocarbon', kind:'mol', spec:'CH2=CH2',     tags:['alkene'] },
    { id:'m_propene', name:'Propene',          sub:'CH₂=CHCH₃ (PP)',   cat:'hydrocarbon', kind:'mol', spec:'CH2=CHCH3',   tags:['alkene'] },
    { id:'m_ethyne',  name:'Ethyne',           sub:'HC≡CH',            cat:'hydrocarbon', kind:'mol', spec:'HC#CH',       tags:['alkyne'] },
    { id:'m_butane',  name:'Butane',           sub:'C₄H₁₀ (Alkane)',   cat:'hydrocarbon', kind:'mol', spec:'CH3CH2CH2CH3',tags:['alkane'] },
    { id:'m_vcm',     name:'Vinyl Chloride',   sub:'CH₂=CHCl (PVC)',   cat:'hydrocarbon', kind:'mol', spec:'CH2=CHCl',    tags:['alkene'] },

    // Alcohols, Aldehydes, Ketones & Acids
    { id:'m_ethanol', name:'Ethanol (1°)',     sub:'CH₃CH₂OH',         cat:'functional', kind:'mol', spec:'CH3CH2OH',         tags:['alc1'] },
    { id:'m_isoprop', name:'Isopropanol (2°)', sub:'CH₃CH(OH)CH₃',     cat:'functional', kind:'mol', spec:'CH3CH(OH)CH3',     tags:['alc2'] },
    { id:'m_tbut',    name:'tert-Butanol (3°)',sub:'(CH₃)₃COH',        cat:'functional', kind:'mol', spec:'CH3C(OH)(CH3)CH3', tags:['alc3'] },
    { id:'m_ethanal', name:'Ethanal',          sub:'CH₃CHO (Ald)',     cat:'functional', kind:'mol', spec:'CH3CHO',           tags:['aldehyde'] },
    { id:'m_acetone', name:'Acetone',          sub:'CH₃COCH₃ (Ket)',   cat:'functional', kind:'mol', spec:'CH3C(=O)CH3',      tags:['ketone'] },
    { id:'m_acetic',  name:'Acetic Acid',      sub:'CH₃COOH',          cat:'functional', kind:'mol', spec:'CH3COOH',          tags:['acid'] },
    { id:'m_methanol',name:'Methanol',         sub:'CH₃OH',            cat:'functional', kind:'mol', spec:'HOCH3',            tags:['alc1'] },

    // Aromatics
    { id:'m_benzene', name:'Benzene',          sub:'C₆H₆',             cat:'aromatic', kind:'mol', spec:'benzene:',              tags:['aromatic'] },
    { id:'m_toluene', name:'Toluene',          sub:'C₆H₅CH₃',          cat:'aromatic', kind:'mol', spec:'benzene:1-CH3',         tags:['aromatic','alkylbenz'] },
    { id:'m_phenol',  name:'Phenol',           sub:'C₆H₅OH',           cat:'aromatic', kind:'mol', spec:'benzene:1-OH',          tags:['aromatic','op_dir'] },
    { id:'m_nitrob',  name:'Nitrobenzene',     sub:'C₆H₅NO₂',          cat:'aromatic', kind:'mol', spec:'benzene:1-NO2',         tags:['aromatic','m_dir'] },
    { id:'m_salicyl', name:'Salicylic Acid',   sub:'2-OH-Benzoic Acid',cat:'aromatic', kind:'mol', spec:'benzene:1-COOH,2-OH',   tags:['aromatic','acid'] },
    { id:'m_benzoic', name:'Benzoic Acid',     sub:'C₆H₅COOH',         cat:'aromatic', kind:'mol', spec:'benzene:1-COOH',        tags:['aromatic','acid','m_dir'] },
    { id:'m_pchlorot',name:'p-Chlorotoluene',  sub:'Cl-C₆H₄-CH₃',      cat:'aromatic', kind:'mol', spec:'benzene:1-CH3,4-Cl',    tags:['aromatic','alkylbenz'] }
  ];

  const RECIPES = [
    { pair:['m_ethene','m_ethene'], title:'Addition Polymerization → PE Plastic (#2/#4)', prodName:'Polyethylene (PE Repeat Unit)', prodSpec:'CH3CH2CH2CH3', byproduct:'–(CH₂–CH₂)ₙ–', condTop:'Catalyst / High P', condBot:'Δ', req:['heat','cat'],
      how:'The π-bond of each ethene opens up so thousands of monomers link head-to-tail into long saturated C–C chains.',
      who:'Alkenes (C=C monomers) such as ethene (PE), propene (PP), vinyl chloride (PVC), and styrene (PS).',
      use:'Produces flexible grocery bags (LDPE) and rigid milk bottles & water tanks (HDPE).' },
    { pair:['m_vcm','m_vcm'], title:'Addition Polymerization → PVC Plastic (#3)', prodName:'PVC Chain Segment', prodSpec:'CH3CH(Cl)CH2CH2Cl', byproduct:'–(CH₂–CHCl)ₙ–', condTop:'Free Radical', condBot:'Δ', req:['heat'],
      how:'Vinyl chloride π-bonds break open and chain-link with chlorine atoms on every second carbon.',
      who:'Haloalkene monomers (CH₂=CHCl).',
      use:'Tough, waterproof PVC (#3) pipes, electrical cable insulation, and flooring.' },

    { pair:['m_ethene','r_h2'], title:'Catalytic Hydrogenation (Alkene → Alkane)', prodName:'Ethane', prodSpec:'CH3CH3', byproduct:'', condTop:'Pt / Pd / Ni', condBot:'25 °C', req:['cat'],
      how:'H₂ adsorbs onto the metal catalyst surface and adds across the weaker C=C π-bond, converting sp² carbons to sp³.',
      who:'Alkenes (C=C), Alkynes (C≡C), and (under harsher conditions) Aromatic rings.',
      use:'Turns liquid vegetable oils (unsaturated) into solid margarine & shortening.' },
    { pair:['m_propene','r_h2'], title:'Catalytic Hydrogenation (Propene → Propane)', prodName:'Propane (LPG)', prodSpec:'CH3CH2CH3', byproduct:'', condTop:'Pt / Ni', condBot:'25 °C', req:['cat'],
      how:'One molecule of H₂ adds across the C=C double bond to saturate propene into propane.',
      who:'Alkenes (C=C) and Alkynes (C≡C).',
      use:'Industrial hydrotreating upgrades refinery alkenes into clean-burning LPG fuel.' },
    { pair:['m_ethyne','r_h2'], title:'Hydrogenation (Alkyne → Alkene)', prodName:'Ethene', prodSpec:'CH2=CH2', byproduct:'', condTop:'Lindlar Pd', condBot:'1 eq H₂', req:['cat'],
      how:'Controlled addition of 1 equivalent of H₂ reduces one π-bond of C≡C into C=C (excess H₂ goes all the way to ethane).',
      who:'Alkynes (C≡C).',
      use:'Key synthetic step to make specific alkenes from terminal alkynes.' },
    { pair:['m_benzene','r_h2'], title:'Aromatic Hydrogenation (Difficult!)', prodName:'Cyclohexane', prodSpec:'cyclo-(CH2-CH2-CH2-CH2-CH2-CH2)', byproduct:'', condTop:'Rh/C-ethanol', condBot:'or Pt-ether (3 H₂)', req:['cat'],
      how:'Because benzene’s delocalized ring is extra stable, hydrogenation happens with difficulty and requires Rh/C or Pt catalyst + 3 H₂.',
      who:'Aromatic rings (requires stronger catalysts than regular alkenes).',
      use:'Produces cyclohexane, the major industrial precursor for Nylon 6,6 fibers.' },

    { pair:['m_ethene','r_br2'], title:'🧪 Br₂ Water Test: POSITIVE! (Orange → Colorless)', prodName:'1,2-Dibromoethane', prodSpec:'BrCH2CH2Br', byproduct:'Colorless', condTop:'Dark / RT', condBot:'No UV needed', req:[],
      how:'The electron-rich C=C π-bond attacks Br₂ immediately, adding two Br atoms across the double bond and decolorizing the orange solution.',
      who:'Alkenes (C=C) and Alkynes (C≡C) react instantly in the dark. Alkanes & Aromatics do NOT!',
      use:'Fast classroom lab test to distinguish unsaturated alkenes from saturated alkanes.' },
    { pair:['m_propene','r_br2'], title:'🧪 Br₂ Water Test: POSITIVE! (Orange → Colorless)', prodName:'1,2-Dibromopropane', prodSpec:'CH3CH(Br)CH2Br', byproduct:'Colorless', condTop:'Dark / RT', condBot:'', req:[],
      how:'Bromine adds across C1=C2 via a cyclic bromonium intermediate to form a vicinal dibromide.',
      who:'Alkenes (C=C) and Alkynes (C≡C).',
      use:'Diagnostic test for unsaturation & synthesis of flame-retardant bromides.' },
    { pair:['m_ethyne','r_br2'], title:'🧪 Br₂ Water Test: POSITIVE! (Decolorizes 2 eq Br₂)', prodName:'1,2-Dibromoethene', prodSpec:'BrCH=CHBr', byproduct:'Colorless', condTop:'Dark / RT', condBot:'', req:[],
      how:'Alkyne π-bonds readily add bromine, turning orange bromine water colorless.',
      who:'Alkynes (C≡C) and Alkenes (C=C).',
      use:'Identifies carbon–carbon triple bonds in unknown hydrocarbon samples.' },

    { pair:['m_ethene','r_h2o'], title:'Acid-Catalyzed Hydration (Ethene → Ethanol)', prodName:'Ethanol (1° Alcohol)', prodSpec:'CH3CH2OH', byproduct:'', condTop:'H₂SO₄ / H₃PO₄', condBot:'H⁺ Catalyst', req:['acid'],
      how:'H⁺ protonates the C=C π-bond to form a carbocation; water then attacks and loses H⁺ to leave an –OH group.',
      who:'Alkenes (C=C).',
      use:'Produces millions of tons of industrial ethanol for solvents and E20/E85 gasohol.' },
    { pair:['m_propene','r_h2o'], title:'Markovnikov Hydration (Propene → Isopropanol)', prodName:'Propan-2-ol (2° Alcohol)', prodSpec:'CH3CH(OH)CH3', byproduct:'', condTop:'H₂O / H⁺', condBot:'Markovnikov', req:['acid'],
      how:'Markovnikov’s Rule: H⁺ adds to the carbon with MORE hydrogens (C1) so the more stable 2° carbocation forms at C2, where –OH attaches!',
      who:'Unsymmetrical alkenes (like propene or but-1-ene).',
      use:'Commercial synthesis of rubbing alcohol (isopropanol) disinfectant.' },

    { pair:['m_ethanol','r_h2so4'], title:'Alcohol Dehydration (Elimination → Alkene)', prodName:'Ethene', prodSpec:'CH2=CH2', byproduct:'+ H₂O', condTop:'conc. H₂SO₄', condBot:'170 °C (Δ)', req:['heat','acid'],
      how:'Acid protonates –OH into a good leaving group (–OH₂⁺); heat eliminates H₂O across adjacent carbons to form a C=C double bond.',
      who:'Alcohols that have at least one β-hydrogen on an adjacent carbon.',
      use:'Converts bio-ethanol from sugarcane into renewable "green ethene" for bio-PE plastics.' },
    { pair:['m_isoprop','r_h2so4'], title:'Alcohol Dehydration (Isopropanol → Propene)', prodName:'Propene', prodSpec:'CH2=CHCH3', byproduct:'+ H₂O', condTop:'conc. H₂SO₄', condBot:'Δ', req:['heat','acid'],
      how:'Protonation of –OH followed by E1/E2 elimination of water creates the C=C alkene.',
      who:'1°, 2°, and 3° alcohols (3° alcohols dehydrate fastest!).',
      use:'Reverse of hydration — useful for converting alcohols into polymerizable alkenes.' },
    { pair:['m_tbut','r_h2so4'], title:'Fast 3° Dehydration (tert-Butanol → Isobutene)', prodName:'2-Methylpropene', prodSpec:'CH2=C(CH3)2', byproduct:'+ H₂O', condTop:'H₂SO₄', condBot:'Warm (Δ)', req:['heat','acid'],
      how:'3° alcohol forms a very stable tertiary carbocation, readily losing a β-H⁺ to form a branched alkene (Zaitsev’s rule).',
      who:'3° alcohols dehydrate even under mild acid & gentle warming.',
      use:'Produces isobutene for synthetic butyl rubber in car tires.' },

    { pair:['m_ethanol','r_pcc'], title:'Mild Oxidation (1° Alcohol → Aldehyde)', prodName:'Ethanal (Acetaldehyde)', prodSpec:'CH3CHO', byproduct:'+ H₂O', condTop:'PCC / CH₂Cl₂', condBot:'Anhydrous', req:[],
      how:'Without water present, PCC removes 2 H atoms cleanly and STOPS at the aldehyde without over-oxidizing to carboxylic acid.',
      who:'1° alcohols → Aldehydes; 2° alcohols → Ketones. 3° alcohols do NOT react.',
      use:'Crucial in perfume and pharmaceutical synthesis when you want an aldehyde, not vinegar!' },
    { pair:['m_ethanol','r_kmno4'], title:'Strong Oxidation (1° Alcohol → Carboxylic Acid)', prodName:'Ethanoic Acid (Vinegar)', prodSpec:'CH3COOH', byproduct:'+ MnO₂ ↓', condTop:'KMnO₄ / H⁺', condBot:'Heat (Δ)', req:['heat'],
      how:'Strong aqueous oxidizer converts the 1° alcohol first to an aldehyde and immediately all the way to a carboxylic acid (–COOH).',
      who:'1° alcohols (have 2 α-H), aldehydes, and alkylbenzenes.',
      use:'Same chemical principle used in breathalyzer tests and vinegar production.' },
    { pair:['m_isoprop','r_kmno4'], title:'2° Alcohol Oxidation (Isopropanol → Acetone)', prodName:'Propanone (Acetone)', prodSpec:'CH3C(=O)CH3', byproduct:'+ MnO₂ ↓', condTop:'KMnO₄ / H⁺', condBot:'Heat (Δ)', req:['heat'],
      how:'Because a 2° alcohol has only ONE α-hydrogen on the C–OH carbon, oxidation stops cleanly at the ketone (C=O).',
      who:'2° alcohols (works with both PCC and KMnO₄).',
      use:'Makes acetone nail polish remover and industrial paint solvent.' },
    { pair:['m_isoprop','r_pcc'], title:'2° Alcohol Oxidation (Isopropanol → Acetone)', prodName:'Propanone (Acetone)', prodSpec:'CH3C(=O)CH3', byproduct:'', condTop:'PCC', condBot:'RT', req:[],
      how:'Removes the single α-H and O–H hydrogen to create a C=O ketone.',
      who:'2° alcohols.',
      use:'Clean laboratory synthesis of ketones.' },
    { pair:['m_ethanal','r_kmno4'], title:'Aldehyde Oxidation (Ethanal → Acetic Acid)', prodName:'Ethanoic Acid', prodSpec:'CH3COOH', byproduct:'+ MnO₂ ↓', condTop:'KMnO₄ / H⁺', condBot:'Purple → Brown', req:[],
      how:'Aldehydes oxidize effortlessly — an oxygen atom inserts into the C–H bond of –CHO to form –COOH.',
      who:'Aldehydes (R–CHO) oxidize easily; Ketones resist mild oxidation!',
      use:'Explains why opened wine turns sour into vinegar when exposed to oxygen.' },
    { pair:['m_ethene','r_kmno4'], title:'🧪 Baeyer’s Test: POSITIVE! (Purple → Brown MnO₂)', prodName:'Ethane-1,2-diol (Glycol)', prodSpec:'HOCH2CH2OH', byproduct:'+ MnO₂ ↓ (Brown)', condTop:'Cold dil. KMnO₄', condBot:'Syn-Dihydroxylation', req:[],
      how:'Cold purple KMnO₄ adds two –OH groups onto the same face of C=C, dropping out brown MnO₂ precipitate.',
      who:'Alkenes (C=C) and Alkynes (C≡C). Alkanes & Benzene stay purple!',
      use:'Classic Baeyer test for alkenes & synthesis of ethylene glycol (PET plastic precursor).' },

    { pair:['m_toluene','r_kmno4'], title:'Benzylic Oxidation (Toluene → Benzoic Acid)', prodName:'Benzoic Acid', prodSpec:'benzene:1-COOH', byproduct:'+ MnO₂ ↓', condTop:'KMnO₄ / OH⁻, 100°C', condBot:'then H⁺', req:['heat'],
      how:'Hot KMnO₄ chews off the entire alkyl side chain down to the benzylic carbon, turning it into –COOH while leaving the stable benzene ring intact!',
      who:'Alkylbenzenes that have at least ONE benzylic C–H hydrogen.',
      use:'Industrial route to benzoic acid food preservative (and p-xylene → terephthalic acid for PET bottles!).' },
    { pair:['m_pchlorot','r_kmno4'], title:'Selective Benzylic Oxidation (p-Chlorotoluene)', prodName:'p-Chlorobenzoic Acid', prodSpec:'benzene:1-COOH,4-Cl', byproduct:'+ MnO₂ ↓', condTop:'KMnO₄ / OH⁻, 100°C', condBot:'then H⁺', req:['heat'],
      how:'Hot KMnO₄ selectively oxidizes the –CH₃ group to –COOH, while the ring –Cl substituent stays untouched.',
      who:'Substituted alkylbenzenes with benzylic hydrogens.',
      use:'Used to make pharmaceutical building blocks and dyes.' },

    { pair:['m_benzene','r_hno3'], title:'Aromatic Nitration (Benzene → Nitrobenzene)', prodName:'Nitrobenzene', prodSpec:'benzene:1-NO2', byproduct:'+ H₂O', condTop:'conc. HNO₃', condBot:'conc. H₂SO₄', req:['acid'],
      how:'H₂SO₄ generates the strong electrophile NO₂⁺, which substitutes one ring H so the aromatic ring keeps its stability (substitution, NOT addition!).',
      who:'Benzene and substituted aromatic rings.',
      use:'First step in producing aniline, paracetamol, and synthetic indigo dye.' },
    { pair:['m_benzene','r_cl2'], title:'Aromatic Chlorination (Benzene → Chlorobenzene)', prodName:'Chlorobenzene', prodSpec:'benzene:1-Cl', byproduct:'+ HCl', condTop:'Cl₂ / FeCl₃', condBot:'Lewis Acid', req:['cat'],
      how:'FeCl₃ polarizes Cl₂ into a potent electrophile that replaces one aromatic H while preserving the delocalized ring.',
      who:'Aromatic rings (benzene, toluene, phenol).',
      use:'Industrial precursor for herbicides, solvents, and adhesives.' },
    { pair:['m_phenol','r_hno3'], title:'Ortho/Para-Directed Nitration (Activating –OH!)', prodName:'o-Nitrophenol (major o/p)', prodSpec:'benzene:1-OH,2-NO2', byproduct:'+ H₂O', condTop:'dil. HNO₃', condBot:'o/p-Director!', req:['acid'],
      how:'The lone pairs on –OH donate electron density into the ring, activating it and directing incoming –NO₂ to ortho (2) and para (4) positions.',
      who:'Aromatics with activating o/p-directors (–OH, –NH₂, –OCH₃, –CH₃).',
      use:'p-Nitrophenol is reduced and acetylated to manufacture Paracetamol (Tylenol).' },
    { pair:['m_toluene','r_cl2'], title:'Ortho/Para-Directed Chlorination (–CH₃ Director)', prodName:'p-Chlorotoluene (o/p)', prodSpec:'benzene:1-CH3,4-Cl', byproduct:'+ HCl', condTop:'Cl₂ / FeCl₃', condBot:'o/p-Director!', req:['cat'],
      how:'Methyl (–CH₃) is an electron-donating o/p-director, guiding Cl⁺ mainly to the less crowded para (4) position.',
      who:'Alkylbenzenes undergoing halogenation.',
      use:'Intermediate for agricultural chemicals and p-chlorobenzoic acid.' },
    { pair:['m_nitrob','r_cl2'], title:'Meta-Directed Chlorination (Deactivating –NO₂!)', prodName:'m-Chloronitrobenzene', prodSpec:'benzene:1-NO2,3-Cl', byproduct:'+ HCl', condTop:'Cl₂ / FeCl₃', condBot:'meta-Director!', req:['cat'],
      how:'–NO₂ withdraws electrons strongly from the ortho & para positions, leaving the META (3) carbon as the least electron-poor site for Cl⁺!',
      who:'Aromatics with meta-directing withdrawers (–NO₂, –COOH, –CHO, –CN).',
      use:'Classic exam principle: electron-withdrawing groups direct incoming substituents to meta!' },

    { pair:['m_acetic','m_ethanol'], title:'Fischer Esterification (Fruity Pear Ester!)', prodName:'Ethyl Ethanoate (Ethyl Acetate)', prodSpec:'CH3C(=O)OCH2CH3', byproduct:'+ H₂O', condTop:'conc. H₂SO₄', condBot:'Reflux (Δ)', req:['heat','acid'],
      how:'Carboxylic acid loses –OH and alcohol loses –H to expel H₂O and form a sweet-smelling ester linkage (–COO–).',
      who:'Any Carboxylic Acid (–COOH) + Alcohol (–OH) with acid catalyst & heat.',
      use:'Gives pear/banana/pineapple fruit flavors and serves as nail polish remover.' },
    { pair:['m_acetic','m_methanol'], title:'Fischer Esterification → Methyl Acetate', prodName:'Methyl Ethanoate', prodSpec:'CH3C(=O)OCH3', byproduct:'+ H₂O', condTop:'H₂SO₄', condBot:'Δ', req:['heat','acid'],
      how:'Condensation of acetic acid and methanol forms an ester bond and releases water.',
      who:'Carboxylic Acids + Alcohols.',
      use:'Fast-evaporating, low-toxicity glue & nail-polish solvent.' },
    { pair:['m_benzoic','m_methanol'], title:'Fischer Esterification → Methyl Benzoate', prodName:'Methyl Benzoate', prodSpec:'benzene:1-COOCH3', byproduct:'+ H₂O', condTop:'H₂SO₄', condBot:'Δ', req:['heat','acid'],
      how:'Benzoic acid condenses with methanol under acid heat to form a fragrant aromatic ester.',
      who:'Aromatic carboxylic acids + alcohols.',
      use:'Used in floral perfumes (feijoa / ylang-ylang scent).' },
    { pair:['m_salicyl','m_methanol'], title:'Esterification → Wintergreen Oil!', prodName:'Methyl Salicylate', prodSpec:'benzene:1-COOCH3,2-OH', byproduct:'+ H₂O', condTop:'H₂SO₄', condBot:'Δ', req:['heat','acid'],
      how:'The –COOH of salicylic acid reacts with methanol to form methyl salicylate, leaving the phenol –OH intact.',
      who:'Salicylic acid + Methanol.',
      use:'Active minty pain-relieving ingredient in sports muscle rubs (Counterpain/balms)!' },
    { pair:['m_salicyl','r_ac2o'], title:'💊 Aspirin Synthesis (Acetylation!)', prodName:'Aspirin (Acetylsalicylic Acid)', prodSpec:'benzene:1-COOH,2-OCOCH3', byproduct:'+ CH₃COOH', condTop:'H₃PO₄ / H₂SO₄', condBot:'Warm', req:['acid'],
      how:'The phenolic –OH of salicylic acid attacks acetic anhydride, converting irritating phenol into a gentler ester (–OCOCH₃).',
      who:'Phenols / Alcohols + Acetic Anhydride.',
      use:'One of the most famous medical syntheses in history — produces Aspirin painkiller!' },

    { pair:['m_acetic','r_nahco3'], title:'🧪 NaHCO₃ Test: POSITIVE! (Vigorous CO₂ Fizz!)', prodName:'Sodium Acetate + CO₂ ↑', prodSpec:'CH3COO-', byproduct:'+ CO₂ ↑ + H₂O', condTop:'aq. NaHCO₃', condBot:'Bubbles!', req:[],
      how:'Carboxylic acids (pKₐ ≈ 4.8) are strong enough to protonate bicarbonate (HCO₃⁻), which decomposes into CO₂ gas bubbles!',
      who:'ONLY Carboxylic Acids (–COOH). Phenols (pKₐ ≈ 10) and Alcohols (pKₐ ≈ 16) do NOT fizz!',
      use:'Go-to lab test to separate carboxylic acids from phenols and alcohols.' },
    { pair:['m_benzoic','r_nahco3'], title:'🧪 NaHCO₃ Test: POSITIVE! (CO₂ Gas Bubbles!)', prodName:'Sodium Benzoate + CO₂ ↑', prodSpec:'benzene:1-COOH', byproduct:'+ CO₂ ↑ + H₂O', condTop:'aq. NaHCO₃', condBot:'Fizz!', req:[],
      how:'Benzoic acid dissolves in aqueous NaHCO₃ as water-soluble sodium benzoate while releasing CO₂ bubbles.',
      who:'Carboxylic Acids (both aliphatic & aromatic).',
      use:'Used to extract carboxylic acids cleanly in organic separation labs.' },
    { pair:['m_salicyl','r_nahco3'], title:'🧪 NaHCO₃ Test: POSITIVE! (–COOH reacts, –OH stays)', prodName:'Sodium Salicylate + CO₂ ↑', prodSpec:'benzene:1-COOH,2-OH', byproduct:'+ CO₂ ↑ + H₂O', condTop:'aq. NaHCO₃', condBot:'Fizz!', req:[],
      how:'Even though salicylic acid has both –COOH and phenol –OH, only the acidic –COOH reacts with weak base NaHCO₃.',
      who:'Carboxylic Acids.',
      use:'Demonstrates acid-strength selectivity (pKₐ 3.0 vs 13).' },
    { pair:['m_ethanal','r_tollens'], title:'🪞 Tollens’ Test: POSITIVE! (Silver Mirror!)', prodName:'Acetate Ion + Ag(s) Mirror', prodSpec:'CH3COO-', byproduct:'+ 2 Ag ↓ (Mirror)', condTop:'[Ag(NH₃)₂]⁺', condBot:'Mild Ox', req:[],
      how:'Aldehydes reduce Ag⁺ ions to metallic silver (Ag⁰), coating the glass flask with a shiny silver mirror!',
      who:'Aldehydes (R–CHO) ONLY. Ketones (like acetone) give NO silver mirror!',
      use:'Classic lab test to distinguish aldehydes from ketones (and originally used to make glass mirrors!).' }
  ];

  const CHALLENGES = [
    { id:'c1', title:'Make Vinegar (Ethanoic Acid) starting from Ethene (2 steps)', hint:'Step 1: Ethene + H₂O/H⁺ → Ethanol. Step 2: Ethanol + KMnO₄ → Ethanoic Acid!', target:'Ethanoic Acid (Vinegar)' },
    { id:'c2', title:'Synthesize Aspirin from Salicylic Acid (1 step)', hint:'Merge Salicylic Acid + Acetic Anhydride!', target:'Aspirin (Acetylsalicylic Acid)' },
    { id:'c3', title:'Make Wintergreen Oil (Methyl Salicylate) (1 step)', hint:'Merge Salicylic Acid + Methanol (Fischer Esterification)!', target:'Methyl Salicylate' },
    { id:'c4', title:'Oxidize Toluene into Benzoic Acid preservative (1 step)', hint:'Merge Toluene + KMnO₄ (Strong Ox)!', target:'Benzoic Acid' },
    { id:'c5', title:'Test which compound gives a Silver Mirror with Tollens’ Reagent!', hint:'Try Ethanal (aldehyde) vs Acetone (ketone) with Tollens’ Test!', target:'Acetate Ion + Ag(s) Mirror' },
    { id:'c6', title:'Make Pear Scent (Ethyl Acetate) from Acetic Acid + Ethanol', hint:'Merge Acetic Acid + Ethanol (Esterification)!', target:'Ethyl Ethanoate (Ethyl Acetate)' },
    { id:'c7', title:'Demonstrate Meta-Direction on Nitrobenzene!', hint:'Merge Nitrobenzene + Cl₂ / FeCl₃ → m-Chloronitrobenzene!', target:'m-Chloronitrobenzene' }
  ];

  function explainNoReaction(a, b) {
    const ids = new Set([a.id, b.id]);
    const hasTag = (t) => (a.tags && a.tags.includes(t)) || (b.tags && b.tags.includes(t));
    if (ids.has('r_br2') && hasTag('alkane')) return { title:'❌ No Reaction in the Dark!', msg:'Alkanes (like butane) only have strong C–C and C–H single bonds. Orange Br₂ water stays ORANGE unless strong UV light is added for radical substitution!' };
    if (ids.has('r_br2') && hasTag('aromatic')) return { title:'❌ No Addition! (Stays Orange)', msg:'Benzene’s delocalized aromatic ring is too stable for simple Br₂ water addition — it needs a Lewis acid catalyst (FeBr₃/FeCl₃) to substitute!' };
    if (ids.has('r_kmno4') && hasTag('alc3')) return { title:'❌ No Oxidation! (3° Alcohol)', msg:'tert-Butanol is a 3° alcohol: the carbon holding –OH has ZERO α-hydrogens, so KMnO₄ cannot oxidize it without breaking C–C bonds!' };
    if (ids.has('r_pcc') && hasTag('alc3')) return { title:'❌ No Oxidation! (3° Alcohol)', msg:'PCC requires at least one α-hydrogen on the C–OH carbon — 3° alcohols resist oxidation!' };
    if (ids.has('r_kmno4') && hasTag('ketone')) return { title:'❌ No Reaction! (Ketone)', msg:'Ketones like acetone have no C–H bond on the carbonyl carbon, so they resist oxidation (unlike aldehydes!).' };
    if (ids.has('r_tollens') && hasTag('ketone')) return { title:'❌ No Silver Mirror! (Negative Tollens’ Test)', msg:'Acetone is a KETONE — Tollens’ reagent only forms a silver mirror with ALDEHYDES (R–CHO)!' };
    if (ids.has('r_nahco3') && (ids.has('m_phenol') || hasTag('alc1') || hasTag('alc2') || hasTag('alc3'))) return { title:'❌ No CO₂ Fizz! (Too Weakly Acidic)', msg:'Phenol (pKₐ ≈ 10) and Alcohols (pKₐ ≈ 16) are weaker acids than carbonic acid (pKₐ ≈ 6.4), so they CANNOT fizz with NaHCO₃ — only Carboxylic Acids (pKₐ ≈ 4.8) fizz!' };
    if (ids.has('r_kmno4') && ids.has('m_benzene')) return { title:'❌ Stays Purple! (Benzene Resists KMnO₄)', msg:'Unsubstituted benzene has no benzylic side chain and resists KMnO₄ — unlike alkenes or toluene!' };
    return { title:'❌ No Standard Reaction', msg:`${a.name} + ${b.name} do not react directly under standard lab conditions. Try pairing an alkene with Br₂/H₂O/H₂, an alcohol with PCC/KMnO₄/H₂SO₄, an acid + alcohol, or an aromatic with HNO₃/Cl₂!` };
  }

  global.ChemReactData = { BLOCKS, RECIPES, CHALLENGES, explainNoReaction, version: '1.0.0' };
})(typeof window !== 'undefined' ? window : globalThis);
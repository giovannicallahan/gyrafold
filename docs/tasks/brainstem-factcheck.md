# Brainstem fact-check

Independent check of `viewer/public/content/brainstem.json`. Each cited text was checked against the full text of the cited PMC article (Agostinelli Results levels A to J and part of the Discussion; Ruchalski, Nguyen, Benghanem, Ford, Abebe, Thapliyal, Mansour in full). Page: `viewer/public/brainstem.html` draws dorsal at the top; `mirror` parts are reflected about x = 200, so a smaller x is more lateral.

## Counts

- SUPPORTED: 63
- OVERSTATED: 10
- (none; flagged schematic): 1
- NOT IN SOURCE: 3

No WRONG verdicts. Every OVERSTATED and NOT IN SOURCE item was reworded (none cut), and no `damage` had to be set to null.

## Sources: citation, url, licence

| Source | Record check | Fix |
|---|---|---|
| agostinelli2023 | J Neurosci 2023 Jan 11;43(2):221-239, PMID 36442999, CC BY 4.0, url matches | none |
| ruchalski2012 | Radiol Res Pract 2012:258524, CC BY 3.0 per PMC; JSON said 'CC BY (open access)' | licence set to CC BY 3.0 |
| nguyen2021 | Insights Imaging 2021;12:151, CC BY 4.0 | none |
| benghanem2020 | Crit Care 2020;24:5, CC BY 4.0 | none |
| ford2013 | Front Hum Neurosci 2013;7:400, CC BY 3.0 per PMC; JSON said 'CC BY (open access)'; author spelled Fitzgerald in PubMed | licence set to CC BY 3.0, spelling matched to PubMed |
| abebe2025 | Radiol Case Rep 2025;20(11):5617-5622, CC BY-NC-ND 4.0 | none. NC-ND: text is paraphrase only, no figures reproduced. |
| thapliyal2022 | J Family Med Prim Care 2022;11(11):7438-7441, CC BY-NC-SA 4.0 | none. NC-SA: Gyrafold is free and non-commercial; paraphrase with credit. |
| mansour2024 | Ann Med Surg 2024;86(8):4825-4831, CC BY-NC-ND 4.0 | none. NC-ND as above. |

## Text checks

| Level | Part | Field | Verdict | What the source says | Fix |
|---|---|---|---|---|---|
| Midbrain | (level) | intro | SUPPORTED | Ruchalski 2.2: RN and oculomotor complex at SC level; 2.3: peduncle and SN at both levels. Nguyen: III nucleus at SC level. | none |
| Midbrain | Superior colliculus | where | SUPPORTED | Ruchalski 2: tectum is most dorsal, dorsal to aqueduct. | none |
| Midbrain | Superior colliculus | what | SUPPORTED | Ruchalski 2.2: SC nuclei govern ocular movements and visual reflexes. | none |
| Midbrain | Superior colliculus | damage | SUPPORTED | Ruchalski 4.1: Parinaud, compression of rostral midbrain and pretectum near SC, usually pineal tumor; upward gaze limited, downward often preserved. | none |
| Midbrain | Periaqueductal gray | where | SUPPORTED | Nguyen: PAG is a large hyperintense ring around the aqueduct. | none |
| Midbrain | Periaqueductal gray | what | SUPPORTED | Nguyen: same; brightest structures on FGATIR. | none |
| Midbrain | Cerebral aqueduct | where | SUPPORTED | Ruchalski 2: tectum dorsal to aqueduct. | none |
| Midbrain | Cerebral aqueduct | what | SUPPORTED | Nguyen: PAG surrounds the aqueduct. | none |
| Midbrain | Oculomotor nucleus | where | SUPPORTED | Ruchalski 2.2: ventral of PAG within medial tegmentum. | none |
| Midbrain | Oculomotor nucleus | what | SUPPORTED | Benghanem Table 2: III controls eye movement and sphincter pupillae. Agostinelli level A: III fibers exit ventrally. | none |
| Midbrain | Oculomotor nucleus | damage | SUPPORTED | Ruchalski 4.2, 4.3: Weber and Claude both include ipsilateral CN III palsy from nucleus or fascicle involvement. | none |
| Midbrain | Red nucleus | where | SUPPORTED | Ruchalski 2.2: medially within the rostral tegmentum. | none |
| Midbrain | Red nucleus | what | OVERSTATED | Benghanem lists posture tone for the red nucleus, and movement control for the substantia nigra. Ruchalski: little is known of its function. | Dropped 'movement control'; now postural tone plus the 'little is known' note. |
| Midbrain | Red nucleus | damage | SUPPORTED | Ruchalski 4.3: insult to RN, brachium conjunctivum or SCP fibers gives incoordination and cerebellar hemiataxia; Claude is contralateral ataxia with ipsilateral III palsy. (Checked: not overstated; this is the same sentence set as the SCP damage.) | none |
| Midbrain | Substantia nigra | where | SUPPORTED | Ruchalski 2.3: pigmented band just dorsal to the cerebral peduncle. | none |
| Midbrain | Substantia nigra | what | OVERSTATED | Postural tone belongs to the red nucleus in Benghanem. SN: movement control (Benghanem), motor control and reward (Ruchalski 2.3). | Removed 'postural tone'; now 'plays a role in motor control'. |
| Midbrain | Substantia nigra | damage | SUPPORTED | Ruchalski 4.2: Weber, other possible findings include contralateral parkinsonian rigidity from SN involvement. | none |
| Midbrain | Cerebral peduncle | where | SUPPORTED | Ruchalski 2: along the ventral aspect, just superior to the pons. | none |
| Midbrain | Cerebral peduncle | what | SUPPORTED | Ruchalski 2.3: CST occupies roughly the middle three fifths. | none |
| Midbrain | Cerebral peduncle | damage | SUPPORTED | Ruchalski 4.2: Weber, ventromedial infarct involves III fibers and crus cerebri; contralateral hemiparesis and lower facial weakness. | none |
| Mid pons | (level) | intro | OVERSTATED | Agostinelli level E: crescentic SCP; Vn travels laterally through the MCP. The cerebellum is attached via the MCP at levels F and G, not stated for E. | Replaced 'joins the cerebellum' with the trigeminal nerve running through the MCP. |
| Mid pons | Basis pontis | where | SUPPORTED | Nguyen: ML separates tegmentum from basis pontis, where the transverse fibers cross. | none |
| Mid pons | Basis pontis | what | SUPPORTED | Ford: MCP pathways run from the cerebral peduncle to pontine nuclei anteriorly, then into the MCP. Nguyen: MCP connects TFP to the cerebellum. | none |
| Mid pons | Basis pontis | damage | SUPPORTED | Nguyen Table 1: TFP 66% of patients, among the most often damaged; no symptoms given (text says so). | none |
| Mid pons | Corticospinal fibers | where | SUPPORTED | Nguyen: CST crosses in the basis pontis. Exact spot flagged schematic. | none |
| Mid pons | Corticospinal fibers | what | SUPPORTED | Benghanem Table 1: pyramidal tracts give voluntary motor control. | none |
| Mid pons | Corticospinal fibers | damage | OVERSTATED | Benghanem: upper motor neuron damage can lead to locked-in syndrome, 'usually' from bilateral pontine white matter lesions. It does not name the tracts. | Reworded to upper motor neuron damage and 'usually' bilateral pontine white matter lesions. |
| Mid pons | Middle cerebellar peduncle | where | SUPPORTED | Nguyen: peduncles are lateral borders. Ford: MCP pathways lie mostly in the anterior pons (tractography of one excised specimen). | none |
| Mid pons | Middle cerebellar peduncle | what | SUPPORTED | Nguyen: MCP connects TFP to the cerebellum. | none |
| Mid pons | Superior cerebellar peduncle | where | SUPPORTED | Agostinelli level E: medial parabrachial nucleus medial to the crescentic SCP. Nguyen: SCP at lateral wall of 4th ventricle. | none (placement flagged schematic) |
| Mid pons | Superior cerebellar peduncle | what | SUPPORTED | Ford: SCP carries cerebellar efferents toward thalamus and cortex, crossing in the decussation. Nguyen: decussation at midbrain level. | none |
| Mid pons | Superior cerebellar peduncle | damage | OVERSTATED | Ruchalski 4.3 gives SCP ataxia at the midbrain (Claude syndrome). Nguyen: SCP 78% in the pons, most affected, no symptoms. The old text blurred the two levels. | Split into 'in the midbrain... (Claude syndrome)' and 'in the pons... lists no symptoms'. |
| Mid pons | Medial lemniscus | where | SUPPORTED | Ford: ML lies in the posterior pons near the midline. Nguyen: ML separates tegmentum from basis. | none (flagged schematic) |
| Mid pons | Medial lemniscus | what | SUPPORTED | Benghanem Table 1: fine touch, vibration, proprioception. | none |
| Mid pons | Medial longitudinal fasciculus | where | SUPPORTED | Nguyen: MLF periventricular midline, double dot, caudal tegmentum pontis. Ford: probable MLF in posterior medial pons. | none |
| Mid pons | Medial longitudinal fasciculus | what | SUPPORTED | Benghanem Table 3: connects the sixth nucleus with the contralateral third. | none |
| Mid pons | Medial longitudinal fasciculus | damage | SUPPORTED | Benghanem Table 3: MLF lesion gives internuclear ophthalmoplegia. | none |
| Mid pons | Fourth ventricle | where | (none; flagged schematic) | No source gives its position at this level. | none |
| Mid pons | Fourth ventricle | what | NOT IN SOURCE | Nguyen only says the superior vestibular nucleus bulges at the lateral wall, at the medulla-pons junction. No source describes the ventricle itself. | Kept the cited fact, stated it as a mention, added the junction. |
| Rostral medulla | (level) | intro | SUPPORTED | Agostinelli level H: IO laterally, ml and py medially. (Sentence cut to under 25 words.) | Split a long sentence. |
| Rostral medulla | Pyramid | where | SUPPORTED | Agostinelli H: IO laterally, ml and py medially. Abebe: ventral segment holds the pyramids. | none |
| Rostral medulla | Pyramid | what | SUPPORTED | Benghanem Table 1. | none |
| Rostral medulla | Pyramid | damage | SUPPORTED | Abebe: infarction of the pyramids leads to motor deficits. | none |
| Rostral medulla | Medial lemniscus | where | SUPPORTED | Abebe: middle segment of the anteromedial medulla houses the ML. | none |
| Rostral medulla | Medial lemniscus | what | SUPPORTED | Benghanem Table 1. | none |
| Rostral medulla | Medial lemniscus | damage | SUPPORTED | Abebe: extension into the ML causes sensory disturbances. | none |
| Rostral medulla | Inferior olive | where | SUPPORTED | Agostinelli H: IO laterally, ml and py medially. | none |
| Rostral medulla | Inferior olive | what | SUPPORTED | Nguyen: CTT comes from the olivary complex (in the pons section). Old wording read as if the atlas said it. | Reworded to attribute it to the MS study. |
| Rostral medulla | Hypoglossal nucleus | where | SUPPORTED | Abebe: dorsal segment holds XII nucleus. Agostinelli: XII nucleus at level I; XIIn exits ventromedially at H. The text already says so, but the drawing placed the nucleus at H without a flag. | Set positionIsSchematic true. |
| Rostral medulla | Hypoglossal nucleus | what | SUPPORTED | Benghanem Table 2: XII supplies glossal muscles. Agostinelli: XII motor nucleus. | none |
| Rostral medulla | Hypoglossal nucleus | damage | SUPPORTED | Abebe: hypoglossal nucleus involvement leads to lingual palsy. | none |
| Rostral medulla | Medial longitudinal fasciculus | where | SUPPORTED | Abebe: dorsal segment holds the MLF and XII nucleus. | none (flagged schematic) |
| Rostral medulla | Medial longitudinal fasciculus | what | SUPPORTED | Benghanem Table 3. | none |
| Rostral medulla | Medial longitudinal fasciculus | damage | SUPPORTED | Abebe: MLF involvement results in nystagmus. | none |
| Rostral medulla | Solitary nucleus and tract | where | SUPPORTED | Agostinelli H: rostral NTS and solitary tract at this level. | none (flagged schematic) |
| Rostral medulla | Solitary nucleus and tract | what | OVERSTATED | Benghanem Table 3: NTS is a medullary center of the cough reflex. Vagal nerve stimulation 'probably modulates' NTS activity; it does not say NTS is 'associated with vagal modulation'. | Reworded to 'listed as a center for the cough reflex' and 'probably modulates'. |
| Rostral medulla | Solitary nucleus and tract | damage | SUPPORTED | Nguyen: solitary nucleus and tract 40% in the medulla; abstract lists it among most frequently affected. | none |
| Rostral medulla | Nucleus ambiguus | where | SUPPORTED | Agostinelli H: AMB within the intermediate reticular zone. | none (flagged schematic) |
| Rostral medulla | Nucleus ambiguus | what | SUPPORTED | Agostinelli H and Thapliyal: position and signs only. | none |
| Rostral medulla | Nucleus ambiguus | damage | SUPPORTED | Thapliyal: dysphagia and dysarthria suggest nucleus ambiguus involvement. | none |
| Rostral medulla | Spinal trigeminal nucleus and tract | where | SUPPORTED | Agostinelli I: SpV dorsolaterally (next level down; text says so). | none (flagged schematic) |
| Rostral medulla | Spinal trigeminal nucleus and tract | what | SUPPORTED | Thapliyal: absent ipsilateral corneal reflex suggests spinal trigeminal nucleus involvement. | none |
| Rostral medulla | Spinal trigeminal nucleus and tract | damage | OVERSTATED | Thapliyal ties only the corneal reflex to the nucleus. Facial pain and temperature loss is listed as the characteristic LMS symptom, not tied to this nucleus. | Reworded: facial pain and temperature loss is a hallmark of LMS; the source links the corneal reflex to the nucleus. |
| Rostral medulla | Inferior cerebellar peduncle | where | SUPPORTED | Nguyen: ICP as a lateral border at the vagus nerve level. | none |
| Rostral medulla | Inferior cerebellar peduncle | what | NOT IN SOURCE | Nguyen says the three peduncles are lateral borders at each level. 'Link the brainstem to the cerebellum' is not stated for the ICP. | Reworded to 'form the lateral borders of the brainstem levels'. |
| Rostral medulla | Inferior cerebellar peduncle | damage | OVERSTATED | Thapliyal gives this in the lateral medullary syndrome list. Bare 'ataxia denotes damage' dropped the context. | Added 'In lateral medullary syndrome, the source links...'. |
| Caudal medulla | (level) | intro | SUPPORTED | Agostinelli J: caudal medulla contains the decussation of the pyramids. | none |
| Caudal medulla | Decussation of the pyramids | where | SUPPORTED | Agostinelli J. | none (flagged schematic) |
| Caudal medulla | Decussation of the pyramids | what | SUPPORTED | Agostinelli J: pyx. | none |
| Caudal medulla | Decussation of the pyramids | damage | OVERSTATED | Mansour: a lateral medullary infarct extends caudally to corticospinal fibers after the crossing, giving ipsilateral hemiparesis. Old text dropped the lateral medullary origin. | Reworded to start with Opalski syndrome and the lateral medullary infarct. |
| Caudal medulla | Dorsal column nuclei | where | SUPPORTED | Agostinelli J lists Gr and Cu, described laterally. Nguyen: fasciculi gather in internal arcuate fibers that cross the midline. | none (flagged schematic) |
| Caudal medulla | Dorsal column nuclei | what | SUPPORTED | Benghanem Table 1; Ford: ML carries information from gracile and cuneate nuclei to the thalamus. | none |
| Caudal medulla | Spinal trigeminal nucleus and tract | where | SUPPORTED | Agostinelli J: denser SpV laterally. | none |
| Caudal medulla | Spinal trigeminal nucleus and tract | what | SUPPORTED | Thapliyal. | none |
| Caudal medulla | Spinal trigeminal nucleus and tract | damage | OVERSTATED | Same as the rostral medulla entry. | Same rewording. |
| Caudal medulla | Spinocerebellar tract | where | SUPPORTED | Nguyen N1 to N4: SCT borders the trigeminal tract laterally, at the cord-medulla junction. | none |
| Caudal medulla | Spinocerebellar tract | what | NOT IN SOURCE | Benghanem Table 2 gives only 'posture' and 'cerebellar ataxia'. 'Carry signals to the cerebellum' and 'coordination' are not stated. | Reworded to posture and cerebellar ataxia. |

## Drawing and placement
Checked against the sources' wording (dorsal up, mirror about x = 200).

- Midbrain: tectum/SC dorsal, PAG with aqueduct inside, III nucleus ventral to PAG, red nucleus ventral and lateral to III, SN just dorsal to the peduncle, peduncle ventral. All agree with Ruchalski and Nguyen. Fix: peduncle outline poked 2 px outside the section; trimmed.
- Mid pons: 4th ventricle dorsal, MLF below it at the midline, SCP at the dorsolateral wall, ML as a flat band at the tegmentum/basis border, basis pontis and corticospinal fibers ventral, MCP lateral. Agrees. Fix: MCP moved lower (cy 192) to sit mostly at the front of the pons (Ford), kept inside the outline.
- Rostral medulla: pyramid ventral-medial, ML behind it, IO ventral-lateral, XII then NTS then ICP from medial to lateral at the dorsal surface (matches Nguyen medial-to-lateral order), MLF ventral to XII, nucleus ambiguus between NTS and IO, spinal trigeminal dorsolateral. Agrees. Fix: IO poked outside the outline and touched the pyramid; IO shrunk, pyramid shifted 4 px medial.
- Caudal medulla: dorsal column nuclei dorsal, spinal trigeminal lateral, spinocerebellar tract lateral to it, decussation ventral. Agrees with Agostinelli J and Nguyen N1 to N4.

No placement contradicts a source. Wrong placements: none.

Placements the sources do not settle (all now carry `positionIsSchematic`): pons corticospinal fibers, superior cerebellar peduncle, medial lemniscus, fourth ventricle; rostral medulla hypoglossal nucleus (added in this check), MLF, solitary nucleus, nucleus ambiguus, spinal trigeminal; caudal medulla decussation, dorsal column nuclei.

Not flagged but only partly settled (judged fine): middle cerebellar peduncle height in the pons, spinocerebellar tract ventral position, red nucleus left-right order against III (Nguyen says III fibers pass through the red nucleus, which supports it being ventral).

Note: Agostinelli's atlas shows the superior colliculus at level B (caudal midbrain) and level A as the upper midbrain with no named red nucleus. The midbrain level title follows Ruchalski (superior colliculus level), which is fine, but the atlas does not map that level one to one.

Not opened: nothing. All eight PMC full texts opened through the PubMed tool. For Agostinelli the Discussion past the cranial-nuclei section and the end matter were not read; WebFetch of the PMC page was used only for the citation and licence.

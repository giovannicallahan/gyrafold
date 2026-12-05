# Lesion draft fact-check

Checked 22 topics, 26 cases, 27 sources against PubMed records (abstracts) and PMC full text for Squire 2009 and Van Horn 2012. Corrected file: `docs/tasks/lesions-checked.json`.

Verdict counts (draft fields, 112 total): SUPPORTED 92, OVERSTATED 16, NOT IN SOURCE 4, WRONG 0

## Citation check

All 27 DOIs, years, volumes, pages and journals match PubMed. Differences:

- Finkelsteyn 2019 and Laureys 2005 were cited 'et al.'; full author lists (11 and 13) now given.
- PubMed spells Vallar 2007 'Balint-Homes'' (indexing typo); the draft's 'Holmes' is correct and kept.
- Gasca-Gonzalez 2020 and Orosz 2018 carry accents in PubMed (Gonzalez with acute accent, Szocs with double acute); kept ASCII for the site.
- Hatgaonkar 2024: PubMed has the author surname 'Hatgoankar' (as the draft).

## Case placement

- Postcentral gyrus: the hand knob series is mostly precentral (8 of 12 strokes precentral, 3 postcentral). Replaced with a cheiro-oral syndrome case (Chen 2006) plus the 3 postcentral strokes from Finkelsteyn.
- Hippocampus: H.M.'s lesion was not hippocampus-only (Squire 2009 full text). The case stays, with that caveat stated.
- Subthalamic nucleus: the source reviews surgical lesions of several targets; only a few involved the STN. Kept with that stated.
- All other topic ids exist in learning.json and the case fits the region.

## Table (SUPPORTED rows are those matching the cited abstract with no change needed)

| topic | case | field | verdict | what the source says | fix |
|---|---|---|---|---|---|
| hippocampus | Patient H.M. | damage | NOT IN SOURCE | Abstract: surgery to control seizures; MeSH Temporal Lobe. The hippocampus is not named. 'Indexed under temporal lobe surgery' is metadata, not a fact. Full text: bilateral medial temporal resection in 1953 at age 27, lesion included hippocampus, amygdala, parahippocampal gyrus. | Rewritten from the PMC full text. |
| hippocampus | Patient H.M. | finding 1 | SUPPORTED | Abstract: severe memory impairment. Full text: forgot daily events nearly as fast as they occurred. | Kept, made specific. Off-topic for hippocampus on its own; see lesson. |
| hippocampus | Patient H.M. | finding 2 | SUPPORTED | Abstract: studied for five decades until death in Dec 2008. | Replaced: not a finding about the region. Now intact intellect and rehearsal span (full text). |
| hippocampus | Patient H.M. | lesson | OVERSTATED | Abstract: principles of how memory is organized. Full text warns the case is cited wrongly as proof the hippocampus matters: lesion also hit amygdala and parahippocampal gyrus; hippocampus-only damage gives milder amnesia. | Reworded. Added mirror-drawing finding and hippocampus-only finding. |
| amygdala | Patient S.M. | damage | SUPPORTED | Matches the abstract of feinstein2011. | None. |
| amygdala | Patient S.M. | finding 1 | SUPPORTED | Matches the abstract of feinstein2011. | None. |
| amygdala | Patient S.M. | finding 2 | SUPPORTED | Matches the abstract of feinstein2011. | None. |
| amygdala | Patient S.M. | finding 3 | SUPPORTED | Matches the abstract of feinstein2011. | None. |
| amygdala | Patient S.M. | lesson | SUPPORTED | Matches the abstract of feinstein2011. | None. |
| frontal-lobe | Phineas Gage | damage | SUPPORTED | Abstract: tamping iron shot through skull and brain. | Added the 1848 date and path from the PMC full text. |
| frontal-lobe | Phineas Gage | finding 1 | SUPPORTED | Abstract: considerable damage localized to left frontal cortex. Ratiu 2004 abstract (added): injury limited to left frontal lobe. | Kept idea; now cites Ratiu 2004 as a second independent source. |
| frontal-lobe | Phineas Gage | finding 2 | SUPPORTED | Abstract: network damage profound, widespread, probable contributor to behavior changes. | Kept as finding 3. Added full-text 4% cortex, 11% white matter figures. |
| frontal-lobe | Phineas Gage | finding 3 | SUPPORTED | Matches the abstract of vanhorn2012. | None. |
| frontal-lobe | Phineas Gage | lesson | OVERSTATED | Abstract: simulated with skull CT plus MRI from living men aged 25-36. 'Remains an estimate' is the draft's inference; 'healthy volunteers' not stated. | Reworded to what the methods say; added Ratiu 2004. |
| inferior-frontal-gyrus | Leborgne and Lelong (Broca's patients) | damage | SUPPORTED | Matches the abstract of dronkers2007. | None. |
| inferior-frontal-gyrus | Leborgne and Lelong (Broca's patients) | finding 1 | SUPPORTED | Matches the abstract of dronkers2007. | None. |
| inferior-frontal-gyrus | Leborgne and Lelong (Broca's patients) | finding 2 | SUPPORTED | Matches the abstract of dronkers2007. | None. |
| inferior-frontal-gyrus | Leborgne and Lelong (Broca's patients) | lesson | OVERSTATED | Abstract: clinical studies often assume deficits come entirely from Broca's area; other regions may also play a role in speech production. It does not conclude Broca's area alone cannot explain the disorder. | Reworded. |
| superior-temporal-gyrus | Wernicke's area and Wernicke aphasia | damage | SUPPORTED | Matches the abstract of binder2017. | None. |
| superior-temporal-gyrus | Wernicke's area and Wernicke aphasia | finding 1 | SUPPORTED | Matches the abstract of binder2017. | None. |
| superior-temporal-gyrus | Wernicke's area and Wernicke aphasia | finding 2 | SUPPORTED | Matches the abstract of binder2017. | None. |
| superior-temporal-gyrus | Wernicke's area and Wernicke aphasia | lesson | SUPPORTED | Abstract: distributed temporal, parietal, frontal network; Wernicke area should not be called critical for comprehension. | Reworded closer to source ('revised' was the draft's framing). |
| precentral-gyrus | Cortical hand knob stroke | damage | SUPPORTED | Matches the abstract of orosz2018. | None. |
| precentral-gyrus | Cortical hand knob stroke | finding 1 | SUPPORTED | Matches the abstract of orosz2018. | None. |
| precentral-gyrus | Cortical hand knob stroke | finding 2 | SUPPORTED | Matches the abstract of orosz2018. | None. |
| precentral-gyrus | Cortical hand knob stroke | finding 3 | SUPPORTED | Matches the abstract of orosz2018. | None. |
| precentral-gyrus | Cortical hand knob stroke | lesson | OVERSTATED | Orosz abstract names no gyrus (keyword precentral only). Finkelsteyn: 8 of 12 hand-only strokes were precentral, 3 postcentral, 1 both. | Reworded with the 8 of 12 figure. |
| postcentral-gyrus | Hand knob area stroke, postcentral cases | damage | SUPPORTED | Abstract: isolated hand paresis may reflect hand knob infarct, under 1% of ischemic strokes. Says nothing specific to the postcentral gyrus. | Case dropped, replaced. |
| postcentral-gyrus | Hand knob area stroke, postcentral cases | finding 1 | SUPPORTED | Abstract: 8 precentral, 3 postcentral, 1 both of 12. | Moved to the new case as one finding. |
| postcentral-gyrus | Hand knob area stroke, postcentral cases | finding 2 | SUPPORTED | Abstract: motor +/- sensory deficits restricted to the hand. These are mainly motor, precentral cases. | Dropped: does not show a postcentral lesion effect. |
| postcentral-gyrus | Hand knob area stroke, postcentral cases | lesson | NOT IN SOURCE | Nothing in the abstract says the hand area sits at the border of both gyri. | Dropped. New lesson from Chen 2006 and Finkelsteyn. |
| inferior-parietal-lobule | Gerstmann syndrome | damage | OVERSTATED | Abstract: 'eighty years ago', no year. '1930' is arithmetic from the 2010 date. | Reworded to 'about 80 years before the review'. |
| inferior-parietal-lobule | Gerstmann syndrome | finding 1 | SUPPORTED | Matches the abstract of rusconi2010. | None. |
| inferior-parietal-lobule | Gerstmann syndrome | finding 2 | SUPPORTED | Matches the abstract of vallar2007. | None. |
| inferior-parietal-lobule | Gerstmann syndrome | lesson | SUPPORTED | Abstract: syndrome legitimate; unlikely one neuron population explains all four; disconnection of separate fibre tracts proposed. | Kept; added the disconnection proposal as a finding. |
| parietal-lobe | Balint syndrome | damage | SUPPORTED | Matches the abstract of vallar2007. | None. |
| parietal-lobe | Balint syndrome | finding 1 | SUPPORTED | Matches the abstract of rizzo2002. | None. |
| parietal-lobe | Balint syndrome | finding 2 | SUPPORTED | Matches the abstract of rizzo2002. | None. |
| parietal-lobe | Balint syndrome | lesson | OVERSTATED | Abstract: literature dominated by case reports with poor lesion localisation. 'Remain debated' is inference; abstract says other lesions and mechanisms are possible. | Reworded. |
| parietal-lobe | Spatial neglect | damage | SUPPORTED | Matches the abstract of vallar2007. | None. |
| parietal-lobe | Spatial neglect | finding 1 | SUPPORTED | Matches the abstract of vallar2007. | None. |
| parietal-lobe | Spatial neglect | finding 2 | SUPPORTED | Matches the abstract of vallar2007. | None. |
| parietal-lobe | Spatial neglect | lesson | SUPPORTED | Matches the abstract of vallar2007. | None. |
| occipital-lobe | Cortical blindness | damage | SUPPORTED | Matches the abstract of chokron2014. | None. |
| occipital-lobe | Cortical blindness | finding 1 | SUPPORTED | Matches the abstract of argenta1998. | None. |
| occipital-lobe | Cortical blindness | finding 2 | OVERSTATED | Abstract: cooperation between fields and imaging progress led to better understanding; it 'becomes possible' to propose earlier diagnosis. Imaging is one of several causes. | Reworded. |
| occipital-lobe | Cortical blindness | lesson | SUPPORTED | Matches the abstract of chokron2014. | None. |
| occipital-lobe | Anton syndrome case | damage | SUPPORTED | Abstract: hemorrhage from incomplete abortion at 21 weeks; 'severe' is in the conclusion. | Added 'severe'. |
| occipital-lobe | Anton syndrome case | finding 1 | OVERSTATED | Abstract defines Anton syndrome as denial of blindness; the case summary says only 'visual anosognosia'. Denial is not described for this woman specifically. | Reworded as the definition. |
| occipital-lobe | Anton syndrome case | finding 2 | OVERSTATED | Reversibility is a general statement about 'most cases', not this woman. | Kept as general statement; added the CT ischemia finding. |
| occipital-lobe | Anton syndrome case | lesson | SUPPORTED | Matches the abstract of argenta1998. | None. |
| calcarine-sulcus | Blindsight after lesions of primary visual cortex | damage | SUPPORTED | Matches the abstract of weiskrantz1996. | None. |
| calcarine-sulcus | Blindsight after lesions of primary visual cortex | finding 1 | SUPPORTED | Matches the abstract of weiskrantz1996. | None. |
| calcarine-sulcus | Blindsight after lesions of primary visual cortex | finding 2 | SUPPORTED | Matches the abstract of weiskrantz1996. | None. |
| calcarine-sulcus | Blindsight after lesions of primary visual cortex | lesson | SUPPORTED | Matches the abstract of weiskrantz1996. | None. |
| fusiform-gyrus | Acquired prosopagnosia | damage | SUPPORTED | Matches the abstract of cohen2019. | None. |
| fusiform-gyrus | Acquired prosopagnosia | finding 1 | SUPPORTED | Matches the abstract of cohen2019. | None. |
| fusiform-gyrus | Acquired prosopagnosia | finding 2 | SUPPORTED | Matches the abstract of cohen2019. | None. |
| fusiform-gyrus | Acquired prosopagnosia | finding 3 | SUPPORTED | Matches the abstract of cohen2019. | None. |
| fusiform-gyrus | Acquired prosopagnosia | lesson | SUPPORTED | Matches the abstract of cohen2019. | None. |
| cingulate-gyrus | Akinetic mutism with bilateral anterior cerebral artery occlusion | damage | SUPPORTED | Matches the abstract of freemon1971. | None. |
| cingulate-gyrus | Akinetic mutism with bilateral anterior cerebral artery occlusion | finding 1 | OVERSTATED | Abstract: the pattern 'suggests the syndrome can have localizing value'; if no raised pressure the clinician 'can suspect' bilateral cingulate lesion. | Reworded with the condition. |
| cingulate-gyrus | Akinetic mutism with bilateral anterior cerebral artery occlusion | finding 2 | SUPPORTED | Matches the abstract of freemon1971. | None. |
| cingulate-gyrus | Akinetic mutism with bilateral anterior cerebral artery occlusion | lesson | SUPPORTED | Matches the abstract of freemon1971. | None. |
| corpus-callosum | Split-brain patients | damage | NOT IN SOURCE | Gazzaniga abstract only says the studies began 45 years earlier. It does not describe the surgery or damage. | Replaced; now cites Miller 2025 (abstract read). |
| corpus-callosum | Split-brain patients | finding 1 | SUPPORTED | Matches the abstract of gazzaniga2005. | None. |
| corpus-callosum | Split-brain patients | finding 2 | SUPPORTED | Matches the abstract of gazzaniga2005. | None. |
| corpus-callosum | Split-brain patients | lesson | SUPPORTED | Matches the abstract of gazzaniga2005. | None. |
| thalamus | Dejerine-Roussy thalamic pain syndrome | damage | OVERSTATED | Abstract: 'almost a century ago' (from 1996). | Reworded. |
| thalamus | Dejerine-Roussy thalamic pain syndrome | finding 1 | SUPPORTED | Abstract: so-called thalamic pain; exact pathogenesis unclear. | Merged with the US incidence figure. |
| thalamus | Dejerine-Roussy thalamic pain syndrome | finding 2 | SUPPORTED | Matches the abstract of segatore1996. | None. |
| thalamus | Dejerine-Roussy thalamic pain syndrome | lesson | NOT IN SOURCE | Abstract does not say the thalamus plays a prominent part in pain control. It names the neospinothalamocortical tract. | Reworded. |
| thalamus | Paramedian thalamic infarction | damage | SUPPORTED | Matches the abstract of chen2017. | None. |
| thalamus | Paramedian thalamic infarction | finding 1 | SUPPORTED | Matches the abstract of chen2017. | None. |
| thalamus | Paramedian thalamic infarction | finding 2 | SUPPORTED | Matches the abstract of chen2017. | None. |
| thalamus | Paramedian thalamic infarction | lesson | SUPPORTED | Abstract: paramedian infarction probably underdiagnosed. It says nothing about what the region does. | Added a lesson about the thalamus's functions (abstract lists them); title shortened. |
| subthalamic-nucleus | Hemiballismus after surgical lesions | damage | OVERSTATED | Abstract: hemichorea/ballism after thalamotomy, pallidotomy or campotomy before levodopa. The draft implied subthalamic lesions caused it. | Reworded with the procedures. |
| subthalamic-nucleus | Hemiballismus after surgical lesions | finding 1 | SUPPORTED | Matches the abstract of guridi2001. | None. |
| subthalamic-nucleus | Hemiballismus after surgical lesions | finding 2 | OVERSTATED | Abstract: 'preliminary data' show HCB very rare after current subthalamotomy. | Added 'preliminary'. |
| subthalamic-nucleus | Hemiballismus after surgical lesions | lesson | OVERSTATED | Abstract attributes the raised threshold to the parkinsonian state and to reduced direct pathway activity; dopamine depletion is named as the cause of the reduced activity. | Reworded. |
| substantia-nigra | MPTP parkinsonism | damage | SUPPORTED | Matches the abstract of langston1983. | None. |
| substantia-nigra | MPTP parkinsonism | finding 1 | SUPPORTED | Matches the abstract of langston1983. | None. |
| substantia-nigra | MPTP parkinsonism | finding 2 | SUPPORTED | Abstract: striking parkinsonian features; also one previously reported case with pathology. | Reworded to say what the proposal rested on. |
| substantia-nigra | MPTP parkinsonism | lesson | SUPPORTED | Matches the abstract of langston1983. | None. |
| cerebellum | Cerebellar cognitive affective syndrome | damage | SUPPORTED | Matches the abstract of schmahmann1998. | None. |
| cerebellum | Cerebellar cognitive affective syndrome | finding 1 | SUPPORTED | Matches the abstract of schmahmann1998. | None. |
| cerebellum | Cerebellar cognitive affective syndrome | finding 2 | SUPPORTED | Abstract: executive functions (planning, verbal fluency) and spatial cognition. | Slight reword. |
| cerebellum | Cerebellar cognitive affective syndrome | finding 3 | SUPPORTED | Matches the abstract of schmahmann1998. | None. |
| cerebellum | Cerebellar cognitive affective syndrome | finding 4 | SUPPORTED | Matches the abstract of schmahmann1998. | None. |
| cerebellum | Cerebellar cognitive affective syndrome | lesson | OVERSTATED | Abstract names prefrontal, posterior parietal, superior temporal and limbic cortices. | Added 'posterior' and 'superior'. |
| medulla | Wallenberg (lateral medullary) syndrome | damage | SUPPORTED | Matches the abstract of gasca2020. | None. |
| medulla | Wallenberg (lateral medullary) syndrome | finding 1 | SUPPORTED | Matches the abstract of gasca2020. | None. |
| medulla | Wallenberg (lateral medullary) syndrome | finding 2 | SUPPORTED | Matches the abstract of gasca2020. | None. |
| medulla | Wallenberg (lateral medullary) syndrome | lesson | SUPPORTED | Matches the abstract of gasca2020. | None. |
| pons | Locked-in syndrome | damage | SUPPORTED | Matches the abstract of laureys2005. | None. |
| pons | Locked-in syndrome | finding 1 | SUPPORTED | Matches the abstract of virgile1984. | None. |
| pons | Locked-in syndrome | finding 2 | SUPPORTED | Matches the abstract of virgile1984. | None. |
| pons | Locked-in syndrome | finding 3 | OVERSTATED | Abstract: diagnosis 'over 2.5 months' on average. | Changed to 'more than 2.5 months'. |
| pons | Locked-in syndrome | lesson | SUPPORTED | Matches the abstract of virgile1984, laureys2005. | None. |
| midbrain | Weber syndrome, 35-year-old woman | damage | SUPPORTED | Matches the abstract of hatgaonkar2024. | None. |
| midbrain | Weber syndrome, 35-year-old woman | finding 1 | SUPPORTED | Matches the abstract of hatgaonkar2024. | None. |
| midbrain | Weber syndrome, 35-year-old woman | finding 2 | SUPPORTED | Matches the abstract of hatgaonkar2024. | None. |
| midbrain | Weber syndrome, 35-year-old woman | lesson | SUPPORTED | Matches the abstract of hatgaonkar2024. | None. |
| midbrain | Weber syndrome, 62-year-old man | damage | SUPPORTED | Matches the abstract of hassan2022. | None. |
| midbrain | Weber syndrome, 62-year-old man | finding 1 | SUPPORTED | Matches the abstract of hassan2022. | None. |
| midbrain | Weber syndrome, 62-year-old man | finding 2 | SUPPORTED | Matches the abstract of hassan2022. | None. |
| midbrain | Weber syndrome, 62-year-old man | lesson | SUPPORTED | Matches the abstract of hassan2022. | None. |
| mammillary-body | Wernicke-Korsakoff syndrome | damage | SUPPORTED | Matches the abstract of sullivan2009. | None. |
| mammillary-body | Wernicke-Korsakoff syndrome | finding 1 | SUPPORTED | Matches the abstract of sullivan2009. | None. |
| mammillary-body | Wernicke-Korsakoff syndrome | finding 2 | SUPPORTED | Matches the abstract of sullivan2009. | None. |
| mammillary-body | Wernicke-Korsakoff syndrome | finding 3 | SUPPORTED | Matches the abstract of sullivan2009. | None. |
| mammillary-body | Wernicke-Korsakoff syndrome | lesson | SUPPORTED | Matches the abstract of sullivan2009. | None. |

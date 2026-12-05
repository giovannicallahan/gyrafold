# Fact-check of cog-part3.json

Checked against PubMed records (title, authors, year, journal, DOI) and abstracts. PMC full text was not opened for any source, so every verdict is at abstract level.

Totals: 150 claims (18 summaries, 89 points, 42 methods, 1 model link). SUPPORTED 115, OVERSTATED 31, NOT IN SOURCE 4, WRONG 0.

Citations: all 52 DOIs resolve to the cited title, authors, year, journal, volume and pages. No hard errors. Minor: Saponjic should carry the diacritics (Šaponjić, fixed); Tokoro 2015 and Doyon 2011 and Šaponjić 2011 are non-English papers with English abstracts only (flagged, kept). `dangelo2018` and `wolff2024` strings are identical to cognition.json.

Model link midbrain to td_learning (TD(0) Learning): kept, reworded. Nasser 2017 names Sutton and Barto's model-free RL prediction error, not TD(0) by name.

| Topic | Field | Verdict | What the source says | Fix |
|---|---|---|---|---|
| corpus-callosum | summary | OVERSTATED | Processing speed and reasoning come only from the agenesis review; ageing review covers transfer, motor, cognitive, emotional functions. | Reworded |
| corpus-callosum | method 1 | OVERSTATED | Abstract says it reviews core deficits in agenesis; it does not describe neuropsychological testing. | Reworded |
| corpus-callosum | p1,2,3,4,5; m2,3 | SUPPORTED | Matches the cited abstract as written | none |
| hypothalamus | summary | NOT IN SOURCE | Cited sources are about orexin only; 'best known for body regulation' is in none of them. | Reworded |
| hypothalamus | point 4 | OVERSTATED | Abstract: activated by anticipation, stress, cues predicting motivationally relevant information (including drugs); 'food cues' appear only as reward-availability signals. | Reworded |
| hypothalamus | method 2 | OVERSTATED | Abstract: 'some studies' verified in animals; human application is expected. 'Much' was too strong. | Reworded |
| hypothalamus | p1,2,3,5; m1 | SUPPORTED | Matches the cited abstract as written | none |
| midbrain | model why 1 | OVERSTATED | Nasser abstract names Sutton and Barto's (1981) model-free RL algorithm, not TD(0) specifically. | Reworded |
| midbrain | summary; p1,2,3,4,5; m1,2 | SUPPORTED | Matches the cited abstract as written | none |
| pons | summary | OVERSTATED | Pontine REM findings are from mice (Kashiwagi); text read as general. | Reworded |
| pons | point 2 | OVERSTATED | Source: shown in mice; 'suggesting' a loop. | Reworded |
| pons | method 2 | OVERSTATED | Schott: mice; imaged neurons are in the dorsomedial medulla, not the pons. | Reworded |
| pons | p1,3,4,5; m1 | SUPPORTED | Matches the cited abstract as written | none |
| medulla | summary | OVERSTATED | REM sleep neurons in Schott are from mice; text read as general. | Reworded |
| medulla | p1,2,3,4,5; m1,2,3 | SUPPORTED | Matches the cited abstract as written | none |
| caudate-nucleus | summary; p1,2,3,4,5; m1,2 | SUPPORTED | Matches the cited abstract as written | none |
| putamen | summary; p1,2,3,4,5; m1,2,3 | SUPPORTED | Matches the cited abstract as written | none |
| globus-pallidus-interna | summary | NOT IN SOURCE | 'Evidence for cognitive roles ... comes from circuit position' is not stated by any cited source. | Reworded |
| globus-pallidus-interna | point 5 | OVERSTATED | Source: 'lack of consensus' in the literature; text read as an open fact about the region. | Reworded |
| globus-pallidus-interna | method 2 | OVERSTATED | Abstract describes firing-pattern model for the basal ganglia generally, not pallidal recordings specifically. | Reworded |
| globus-pallidus-interna | p1,2,3,4; m1 | SUPPORTED | Matches the cited abstract as written | none |
| subthalamic-nucleus | point 4 | OVERSTATED | Source: 'first causal evidence that STN is likely involved'. | Reworded |
| subthalamic-nucleus | summary; p1,2,3,5; m1,2,3 | SUPPORTED | Matches the cited abstract as written | none |
| pulvinar | point 3 | OVERSTATED | Lakatos comments on animal recordings (Zhou et al.); abstract says 'provide evidence'. | Reworded |
| pulvinar | method 1 | OVERSTATED | Source is a commentary on animal work; species not stated in abstract (MeSH: Animals). | Reworded |
| pulvinar | summary; p1,2,4,5; m2,3 | SUPPORTED | Matches the cited abstract as written | none |
| lateral-geniculate | summary; p1,2,3,4,5; m1,2 | SUPPORTED | Matches the cited abstract as written | none |
| medial-geniculate | summary | OVERSTATED | 'Relays' is not in the MGB sources; Tokoro says it filters auditory information. | Reworded |
| medial-geniculate | point 3 | OVERSTATED | Pannese covers the whole subcortical auditory pathway (incl. inferior colliculus, amygdala); not MGB-specific. | Reworded |
| medial-geniculate | point 5 | OVERSTATED | Source: 'thalamic changes with tinnitus', not specific to the MGB. | Reworded |
| medial-geniculate | method 1 | OVERSTATED | Abstract says increases 'have been shown' in animal models; recordings are not named. | Reworded |
| medial-geniculate | method 2 | OVERSTATED | Source: 'propose a model'; not located to the MGB. | Reworded |
| medial-geniculate | p1,2,4 | SUPPORTED | Matches the cited abstract as written | none |
| dorsomedial-thalamic-nucleus | point 4 | OVERSTATED | Source: animal models 'have been employed'; 'most' evidence is not stated. | Reworded |
| dorsomedial-thalamic-nucleus | method 1 | OVERSTATED | Wolff: 'recent progress in experimental techniques'; no method named. | Cut |
| dorsomedial-thalamic-nucleus | summary; p1,2,3,5; m2 | SUPPORTED | Matches the cited abstract as written | none |
| anterior-thalamic-nucleus | point 4 | OVERSTATED | Source: 'Recent evidence suggests'. | Reworded |
| anterior-thalamic-nucleus | point 5 | OVERSTATED | Source: only ANT is FDA-approved; 'usually transient'. | Reworded |
| anterior-thalamic-nucleus | summary; p1,2,3; m1,2 | SUPPORTED | Matches the cited abstract as written | none |
| fornix | summary; p1,2,3,4,5; m1,2,3 | SUPPORTED | Matches the cited abstract as written | none |
| mammillary-body | summary | NOT IN SOURCE | 'Small hypothalamic nuclei' is in none of the cited sources. | Reworded |
| mammillary-body | point 1 | OVERSTATED | Source: 'Recent evidence suggests'. | Reworded |
| mammillary-body | point 5 | OVERSTATED | Source: 3 pituitary tumours compressed mammillary bodies; the 4th was a craniopharyngioma compressing midline diencephalic structures; cause 'probably' pressure. | Reworded |
| mammillary-body | p2,3,4; m1,2 | SUPPORTED | Matches the cited abstract as written | none |
| dentate-nucleus | summary | NOT IN SOURCE | 'Main output of the lateral cerebellum' and its cognitive/affective role are not in the cited abstracts. | Reworded |
| dentate-nucleus | point 1 | OVERSTATED | D'Angelo describes the deep cerebellar nuclei (DCN) as a group; the dentate is not named. | Reworded |
| dentate-nucleus | point 2 | OVERSTATED | Same: DCN, not dentate specifically. | Reworded |
| dentate-nucleus | method 1 | OVERSTATED | Abstract says 'recent data'; tracing is not named, species not stated. | Reworded |
| dentate-nucleus | method 2 | OVERSTATED | Source: 7 DYT1 brains (4 manifesting, 3 not) and 5 controls; about dystonia, not cognition. | Reworded (kept, clearly labelled) |
| dentate-nucleus | p3,4 | SUPPORTED | Matches the cited abstract as written | none |
| cerebellum-crus-i-ii | point 5 | OVERSTATED | D'Angelo: whole cerebellum, not Crus I/II; cut as region mismatch. | Cut |
| cerebellum-crus-i-ii | method 2 | OVERSTATED | Bostan abstract does not mention Crus I/II or cognitive territories by lobule; region mismatch, cut. | Cut |
| cerebellum-crus-i-ii | summary; p1,2,3,4; m1 | SUPPORTED | Matches the cited abstract as written | none |

Region fit: pons and medulla REM findings are mouse work; GPi and dentate sources describe motor circuits and disease, not cognition; medial geniculate sources (Pannese, tinnitus imaging) are partly not MGB-specific; Crus I/II claims from D'Angelo and Bostan were cut as whole-cerebellum.
Known weak spots outcome: pons (reworded, mice labelled), globus-pallidus-interna (summary and method reworded, kept as motor-only), medial-geniculate (4 fields reworded), dentate-nucleus (summary, 3 fields reworded, 2 points rely on DCN as a group), cerebellum-crus-i-ii (2 fields cut, 4 points and 1 method left).

export const PROFESSORIAL_AWARDS = [
  {
    id: 1,
    category: 'PROFESSORIAL',
    tier: 'NATIONAL',
    title: 'National Professorial Scholar of the Year (Nigeria)',
    country: 'Nigeria',
    description: 'Recognizing outstanding academic output, high impact research, and national leadership across Nigerian universities.',
    award_value: {
      prize_amount: '$5,000',
      plaque: 'National Academic Laureate Plaque',
      icon_items: 'Gold Medal Pin of Excellence',
      podcast_interview: 'Exclusive Feature on The Pan-African Scholars Podcast'
    },
    evaluation_index: [
      { rule: 'Attended at least 3 conferences within Nigeria in the last 3 years (including evaluation year)', benchmark: '>= 3 Conferences', key: 'conferences_last_3_years' },
      { rule: 'Cited by researchers across different regions (West, East, South, North Nigeria)', benchmark: 'All 4 Regional Citations', key: 'national_citation_spread' },
      { rule: 'At least 25 total publications by evaluation year', benchmark: '>= 25 Publications', key: 'min_publications' },
      { rule: 'At least 1 publication in Q1 journal OR at least 3 in Q2 in evaluation year', benchmark: '>= 1 Q1 or >= 3 Q2', key: 'q1_q2_journals' },
      { rule: 'At least 2,500 citations by evaluation year', benchmark: '>= 2,500 Citations', key: 'min_citations' },
      { rule: 'At least h-index of 15 by evaluation year', benchmark: '>= 15 h-index', key: 'min_h_index' },
      { rule: 'Supervised at least 5 MSc and 3 PhD graduates', benchmark: '>= 5 MSc & 3 PhD', key: 'graduates_supervised' },
      { rule: 'At least 1 local/national research collaboration within the last 5 years', benchmark: '>= 1 Collaboration', key: 'national_collaboration' },
      { rule: 'At least 1 research grant within the last 5 years', benchmark: '>= 1 Grant', key: 'research_grants' }
    ],
    year: 2027
  },
  {
    id: 2,
    category: 'PROFESSORIAL',
    tier: 'CONTINENTAL',
    title: 'Continental Professorial Scholar of the Year (Africa)',
    country: null,
    description: 'The highest continental academic honour, celebrating pioneering research that addresses African development and cross-border innovation.',
    award_value: {
      prize_amount: '$15,000',
      plaque: 'Pan-African Scholar Trophy',
      icon_items: 'Pan-African Scholars Commemorative Insignia',
      podcast_interview: 'Continental Broadcast & Documentary Feature'
    },
    evaluation_index: [
      { rule: 'Attended at least 2 conferences on the African continent in the last 3 years', benchmark: '>= 2 Continental Conferences', key: 'continental_conferences' },
      { rule: 'Cited by researchers from diverse African regions (West, East, South, North)', benchmark: 'Pan-African Regional Spread', key: 'continental_citations' },
      { rule: 'At least 50 total publications by evaluation year', benchmark: '>= 50 Publications', key: 'min_publications' },
      { rule: 'At least 2 publications in Q1 journal OR at least 5 in Q2 in evaluation year', benchmark: '>= 2 Q1 or >= 5 Q2', key: 'q1_q2_journals' },
      { rule: 'At least 5,000 citations by evaluation year', benchmark: '>= 5,000 Citations', key: 'min_citations' },
      { rule: 'At least h-index of 25 by evaluation year', benchmark: '>= 25 h-index', key: 'min_h_index' },
      { rule: 'Supervised at least 10 MSc and 5 PhD graduates', benchmark: '>= 10 MSc & 5 PhD', key: 'graduates_supervised' },
      { rule: 'At least 1 research grant (national/continental/international) in last 3 years', benchmark: '>= 1 Grant (3 yrs)', key: 'research_grants' },
      { rule: 'At least 1 continental or international collaboration in last 3 years', benchmark: '>= 1 Continental Collab', key: 'continental_collaboration' }
    ],
    year: 2027
  },
  {
    id: 3,
    category: 'PROFESSORIAL',
    tier: 'GLOBAL',
    title: 'Global Professorial Scholar of the Year',
    country: null,
    description: 'Honouring an African scholar whose breakthrough contributions have gained definitive international acclaim and worldwide adoption.',
    award_value: {
      prize_amount: '$30,000',
      plaque: 'Global Academic Laureate Plaque & Sash',
      icon_items: 'Custom Diamond Lapel & Medal of Honour',
      podcast_interview: 'Global Keynote Address & International Media Circuit'
    },
    evaluation_index: [
      { rule: 'Attended conferences on at least 2 continents in the last 3 years', benchmark: '>= 2 Continents', key: 'global_conferences' },
      { rule: 'Cited by researchers from all continents (Africa, Europe, Asia, Americas, Oceania)', benchmark: 'Worldwide Citations', key: 'global_citations' },
      { rule: 'At least 75 total publications by evaluation year', benchmark: '>= 75 Publications', key: 'min_publications' },
      { rule: 'At least 3 publications in Q1 journal OR at least 10 in Q2 in evaluation year', benchmark: '>= 3 Q1 or >= 10 Q2', key: 'q1_q2_journals' },
      { rule: 'At least 2 publications in journals with Impact Factor (IF) > 10 in evaluation year', benchmark: '>= 2 IF > 10', key: 'high_impact_publications' },
      { rule: 'At least 50,000 citations by evaluation year', benchmark: '>= 50,000 Citations', key: 'min_citations' },
      { rule: 'At least h-index of 50 by evaluation year', benchmark: '>= 50 h-index', key: 'min_h_index' },
      { rule: 'Supervised at least 10 MSc and 10 PhD graduates', benchmark: '>= 10 MSc & 10 PhD', key: 'graduates_supervised' },
      { rule: 'At least 1 international collaboration in last 3 years', benchmark: '>= 1 Global Collab', key: 'international_collaboration' },
      { rule: 'At least 2 research grants (national/continental/international) in last 3 years', benchmark: '>= 2 Major Grants', key: 'research_grants' }
    ],
    year: 2027
  }
];

export const DOCTORAL_AWARDS = [
  {
    id: 4,
    category: 'DOCTORAL',
    tier: 'NATIONAL',
    title: 'National Doctoral Scholar of the Year (Nigeria)',
    country: 'Nigeria',
    description: 'Recognizing emerging doctoral scholars and PhD researchers demonstrating outstanding citation velocity and national peer impact.',
    award_value: {
      prize_amount: '$2,500',
      plaque: 'Plaque award',
      icon_items: 'Icon item/s',
      podcast_interview: 'Interview/Podcast session with doctoral person of the year'
    },
    evaluation_index: [
      { rule: 'Attended at least one (1) conference within the country WITHIN the last three years (with the year of evaluation included)', benchmark: '>= 1 Conference within country (last 3 yrs)', key: 'conferences_last_3_years' },
      { rule: 'At least 25 publications BY the year of the evaluation', benchmark: '>= 25 Publications', key: 'min_publications' },
      { rule: 'At least one (1) publication in Q1 journal or at least three (3) publications in Q2 IN the year of the evaluation', benchmark: '>= 1 Q1 or >= 3 Q2 (eval year)', key: 'q1_q2_journals' },
      { rule: 'At least 2000 citations BY the year of the evaluation', benchmark: '>= 2,000 Citations', key: 'min_citations' },
      { rule: 'At least h-index 12 BY the year of the evaluation', benchmark: '>= 12 h-index', key: 'min_h_index' },
      { rule: 'At least 3 MSc (graduating PhD/s is an added advantage) BY the year of the evaluation', benchmark: '>= 3 MSc (PhD added advantage)', key: 'graduates_supervised' },
      { rule: 'At least one (1) collaboration (locally/national) WITHIN the last five years (with the year of evaluation included)', benchmark: '>= 1 Collaboration locally/national (last 5 yrs)', key: 'national_collaboration' }
    ],
    year: 2027
  },
  {
    id: 5,
    category: 'DOCTORAL',
    tier: 'CONTINENTAL',
    title: 'Continental Doctoral Scholar of the Year (Africa)',
    country: null,
    description: 'Celebrating high-caliber African doctoral researchers and PhD fellows whose cross-regional investigations address key African challenges.',
    award_value: {
      prize_amount: '$7,500',
      plaque: 'Plaque award',
      icon_items: 'Icon item/s',
      podcast_interview: 'Interview/Podcast session with doctoral person of the year'
    },
    evaluation_index: [
      { rule: 'Attended one (1) conference on the continent (Africa) WITHIN the last three years (with the year of evaluation included)', benchmark: '>= 1 Conference in Africa (last 3 yrs)', key: 'continental_conferences' },
      { rule: 'Cited by researchers from different regions of Africa: west, east, south, north BY the year of the evaluation', benchmark: 'Cited by West, East, South & North Africa', key: 'continental_citations' },
      { rule: 'At least 40 publications BY the year of the evaluation', benchmark: '>= 40 Publications', key: 'min_publications' },
      { rule: 'At least one (1) publication in Q1 journal or at least three (3) publications in Q2 IN the year of the evaluation', benchmark: '>= 1 Q1 or >= 3 Q2 (eval year)', key: 'q1_q2_journals' },
      { rule: 'At least 3500 citations BY the year of the evaluation', benchmark: '>= 3,500 Citations', key: 'min_citations' },
      { rule: 'At least h-index 20 BY the year of the evaluation', benchmark: '>= 20 h-index', key: 'min_h_index' },
      { rule: 'At least 5 MSc & 2 PhD BY the year of the evaluation', benchmark: '>= 5 MSc & 2 PhD', key: 'graduates_supervised' },
      { rule: 'At least one (1) research grant (national/continental/international) WITHIN the last three years (with the year of evaluation included)', benchmark: '>= 1 Research Grant (last 3 yrs)', key: 'research_grants' }
    ],
    year: 2027
  },
  {
    id: 6,
    category: 'DOCTORAL',
    tier: 'GLOBAL',
    title: 'Global Doctoral Scholar of the Year',
    country: null,
    description: 'Honouring an extraordinary African doctoral scholar whose PhD discoveries and international collaborations achieve world-class recognition.',
    award_value: {
      prize_amount: '$15,000',
      plaque: 'Plaque award',
      icon_items: 'Icon item/s',
      podcast_interview: 'Interview/Podcast session with doctoral person of the year'
    },
    evaluation_index: [
      { rule: 'Attended conference on at least one (1) continent (Africa, Europe, Asia, South America, North America, Oceania) WITHIN the last three years (with the year of evaluation included)', benchmark: 'Conference on >= 1 Continent (last 3 yrs)', key: 'global_conferences' },
      { rule: 'Cited by researchers from all the continents: Africa, Europe, Asia, South America, North America, Oceania BY the year of the evaluation', benchmark: 'Cited Across All Continents', key: 'global_citations' },
      { rule: 'At least 60 publications BY the year of the evaluation', benchmark: '>= 60 Publications', key: 'min_publications' },
      { rule: 'At least two (2) publications in Q1 journal or at least seven (7) publications in Q2 IN the year of the evaluation', benchmark: '>= 2 Q1 or >= 7 Q2 (eval year)', key: 'q1_q2_journals' },
      { rule: 'At least one (1) publications in journal’s of impact factor (IF) >10 IN the year of the evaluation', benchmark: '>= 1 Publication in IF > 10 Journal', key: 'high_impact_publications' },
      { rule: 'At least 10000 citations BY the year of the evaluation', benchmark: '>= 10,000 Citations', key: 'min_citations' },
      { rule: 'At least h-index 35 BY the year of the evaluation', benchmark: '>= 35 h-index', key: 'min_h_index' },
      { rule: 'At least 7 MSc & 5 PhD BY the year of the evaluation', benchmark: '>= 7 MSc & 5 PhD Supervised', key: 'graduates_supervised' },
      { rule: 'At least one (1) international collaboration WITHIN the last three years (with the year of evaluation included)', benchmark: '>= 1 International Collaboration (last 3 yrs)', key: 'international_collaboration' },
      { rule: 'At least one (1) research grant (national/continental/international) WITHIN the last three years (with the year of evaluation included)', benchmark: '>= 1 Research Grant (last 3 yrs)', key: 'research_grants' }
    ],
    year: 2027
  }
];

export const COMING_SOON_PROGRAMS = [
  {
    id: 'hall-of-fame',
    title: 'African Scholar Hall of Fame',
    subtitle: 'Lifetime continental recognition for pioneering African scholars.'
  },
  {
    id: 'professorial-service-award',
    title: 'Professorial Service Award',
    subtitle: 'Honouring distinguished service (>10 years on Professorship).'
  },
  {
    id: 'research-grant',
    title: 'Research Grant',
    subtitle: 'Direct competitive funding for high-impact African research projects.'
  },
  {
    id: 'travel-grant',
    title: 'Travel Grant',
    subtitle: 'Support for international conferences, symposia, and academic exchanges.'
  },
  {
    id: 'apc-grant',
    title: 'APC Grant',
    subtitle: 'Article Processing Charge support for open-access journal publications.'
  },
  {
    id: 'workshop-grant',
    title: 'Workshop Grant',
    subtitle: 'Funding for organising academic workshops and specialist training.'
  }
];

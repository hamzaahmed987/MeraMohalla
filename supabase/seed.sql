-- MeraMohalla: Demo Seed Data (30 realistic Karachi civic issues, is_demo = true)
-- Safe to re-run: replaces existing demo issues cleanly without touching real citizen reports.
-- Note: Crime coordinates (snatching/theft) are rounded to 3 decimals (~100 m) for privacy.
-- Includes 4 deliberate SQL hotspot pairs (open crime within 150 m of an open streetlight issue).

begin;

delete from public.issues where is_demo = true;

insert into public.issues (
  id, category, title, summary, urgency, department, status, area,
  lat, lng, location, report_count, is_demo, created_at, resolved_at
)
values
  -- ==========================================================================
  -- HOTSPOT PAIR 1: Gulshan-e-Iqbal Block 5 (~60 m apart -> Priority: police + power)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000001',
    'snatching',
    'Evening phone snatching near service lane',
    'Multiple commuters reported mobile snatching incidents along the unlit service lane in Gulshan-e-Iqbal Block 5 after sunset.',
    5, 'police', 'confirmed', 'Gulshan-e-Iqbal',
    24.920, 67.093,
    extensions.st_makepoint(67.093, 24.920)::extensions.geography,
    4, true, now() - interval '18 hours', null
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'streetlight',
    'Five consecutive streetlights out in Block 5',
    'A stretch of five streetlamp poles has remained dark for over two weeks near the Block 5 park corner, reducing evening visibility.',
    4, 'power', 'confirmed', 'Gulshan-e-Iqbal',
    24.9204, 67.0934,
    extensions.st_makepoint(67.0934, 24.9204)::extensions.geography,
    5, true, now() - interval '3 days', null
  ),

  -- ==========================================================================
  -- HOTSPOT PAIR 2: Saddar Empress Market (~82 m apart -> Priority: police + power)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000003',
    'theft',
    'Parked motorcycle theft near market side street',
    'Two parked motorcycles were reported stolen in the dim parking lane behind Empress Market during evening shopping hours.',
    4, 'police', 'confirmed', 'Saddar',
    24.861, 67.028,
    extensions.st_makepoint(67.028, 24.861)::extensions.geography,
    3, true, now() - interval '2 days', null
  ),
  (
    '00000000-0000-4000-8000-000000000004',
    'streetlight',
    'Broken sodium lamps along market pedestrian lane',
    'Three overhead streetlights along the Saddar market side road are completely dead, leaving the bus stop and walkway dark.',
    4, 'power', 'pending', 'Saddar',
    24.8615, 67.0286,
    extensions.st_makepoint(67.0286, 24.8615)::extensions.geography,
    2, true, now() - interval '4 days', null
  ),

  -- ==========================================================================
  -- HOTSPOT PAIR 3: PECHS Block 6 (~67 m apart -> Priority: police + power)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000005',
    'snatching',
    'Late-evening bag snatching on Shahrah-e-Faisal turn',
    'Residents reported snatching attempts near the darkened turnoff leading into PECHS Block 6 residential lanes.',
    5, 'police', 'in_progress', 'PECHS',
    24.872, 67.059,
    extensions.st_makepoint(67.059, 24.872)::extensions.geography,
    4, true, now() - interval '30 hours', null
  ),
  (
    '00000000-0000-4000-8000-000000000006',
    'streetlight',
    'Streetlights flickering and dead on Block 6 link road',
    'The main feeder streetlights along the PECHS Block 6 link road stopped working after recent cable maintenance.',
    4, 'power', 'confirmed', 'PECHS',
    24.8724, 67.0595,
    extensions.st_makepoint(67.0595, 24.8724)::extensions.geography,
    3, true, now() - interval '5 days', null
  ),

  -- ==========================================================================
  -- HOTSPOT PAIR 4: Korangi Industrial Road (~68 m apart -> Priority: police + power)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000007',
    'snatching',
    'Shift-change commuter snatching near bus stop',
    'Factory workers returning after the evening shift reported snatching near an unlit bus stop along Korangi Road.',
    5, 'police', 'pending', 'Korangi',
    24.832, 67.131,
    extensions.st_makepoint(67.131, 24.832)::extensions.geography,
    2, true, now() - interval '12 hours', null
  ),
  (
    '00000000-0000-4000-8000-000000000008',
    'streetlight',
    'Dark bus stop stretch on Korangi main corridor',
    'Streetlight poles along a 200-meter bus stop corridor in Korangi have no working bulbs, creating safety hazards at dusk.',
    4, 'power', 'in_progress', 'Korangi',
    24.8325, 67.1314,
    extensions.st_makepoint(67.1314, 24.8325)::extensions.geography,
    3, true, now() - interval '4 days', null
  ),

  -- ==========================================================================
  -- OPEN MANHOLES (High urgency life-safety hazards)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000009',
    'open_manhole',
    'Uncovered deep manhole outside primary school',
    'A sewage manhole cover is missing right beside the footpath near a school gate in Gulshan-e-Iqbal Block 13-D. Immediate hazard for children.',
    5, 'water_sewerage', 'confirmed', 'Gulshan-e-Iqbal',
    24.9092, 67.0815,
    extensions.st_makepoint(67.0815, 24.9092)::extensions.geography,
    6, true, now() - interval '9 hours', null
  ),
  (
    '00000000-0000-4000-8000-000000000010',
    'open_manhole',
    'Broken manhole slab on North Nazimabad Block H lane',
    'The concrete cover collapsed under a delivery truck, leaving a wide open pit partially hidden by rainwater.',
    5, 'water_sewerage', 'in_progress', 'North Nazimabad',
    24.9385, 67.0442,
    extensions.st_makepoint(67.0442, 24.9385)::extensions.geography,
    4, true, now() - interval '22 hours', null
  ),
  (
    '00000000-0000-4000-8000-000000000011',
    'open_manhole',
    'Open gutter near Federal B Area Block 7 roundabout',
    'A missing iron cover on the main turning lane poses a severe danger to motorcyclists at night.',
    5, 'water_sewerage', 'confirmed', 'Federal B Area',
    24.9268, 67.0644,
    extensions.st_makepoint(67.0644, 24.9268)::extensions.geography,
    5, true, now() - interval '15 hours', null
  ),
  (
    '00000000-0000-4000-8000-000000000012',
    'open_manhole',
    'Missing drain cover near Malir Halt service road',
    'Open storm drain beside the pedestrian crossing has no barrier or warning sign.',
    4, 'water_sewerage', 'pending', 'Malir',
    24.8924, 67.1862,
    extensions.st_makepoint(67.1862, 24.8924)::extensions.geography,
    2, true, now() - interval '6 hours', null
  ),

  -- ==========================================================================
  -- BROKEN ROADS
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000013',
    'broken_road',
    'Deep craters across University Road feeder lane',
    'Severe asphalt collapse and deep potholes are causing daily bottlenecks and damaging commuter vehicles near Block 7.',
    3, 'roads', 'confirmed', 'Gulshan-e-Iqbal',
    24.9165, 67.0985,
    extensions.st_makepoint(67.0985, 24.9165)::extensions.geography,
    7, true, now() - interval '6 days', null
  ),
  (
    '00000000-0000-4000-8000-000000000014',
    'broken_road',
    'Collapsed road patch on Tariq Road commercial strip',
    'Excavation work left an unpaved trench across two lanes, forcing traffic onto one narrow strip.',
    3, 'roads', 'in_progress', 'PECHS',
    24.8712, 67.0518,
    extensions.st_makepoint(67.0518, 24.8712)::extensions.geography,
    4, true, now() - interval '5 days', null
  ),
  (
    '00000000-0000-4000-8000-000000000015',
    'broken_road',
    'Damaged speed breaker and sunken asphalt in DHA Phase 6',
    'Broken concrete blocks near Khayaban-e-Shahbaz intersection pose a hazard for two-wheelers.',
    2, 'roads', 'pending', 'DHA',
    24.8065, 67.0642,
    extensions.st_makepoint(67.0642, 24.8065)::extensions.geography,
    2, true, now() - interval '3 days', null
  ),
  (
    '00000000-0000-4000-8000-000000000016',
    'broken_road',
    'Sunken intersection near Shah Faisal Colony bridge',
    'Repeated standing water eroded the bridge approach road, creating deep ruts for buses and rickshaws.',
    4, 'roads', 'confirmed', 'Shah Faisal Colony',
    24.8794, 67.1525,
    extensions.st_makepoint(67.1525, 24.8794)::extensions.geography,
    5, true, now() - interval '4 days', null
  ),

  -- ==========================================================================
  -- WATER & SEWAGE
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000017',
    'water_sewage',
    'Overflowing main sewer line in Lyari Sector B',
    'Sewage has been pooling across two residential streets for four days, blocking access to homes and shops.',
    4, 'water_sewerage', 'confirmed', 'Lyari',
    24.8685, 66.9942,
    extensions.st_makepoint(66.9942, 24.8685)::extensions.geography,
    5, true, now() - interval '4 days', null
  ),
  (
    '00000000-0000-4000-8000-000000000018',
    'water_sewage',
    'Burst clean water pipeline wasting water in Clifton Block 2',
    'A ruptured underground supply line has been gushing clean water onto the roadside since yesterday morning.',
    4, 'water_sewerage', 'in_progress', 'Clifton',
    24.8152, 67.0228,
    extensions.st_makepoint(67.0228, 24.8152)::extensions.geography,
    3, true, now() - interval '26 hours', null
  ),
  (
    '00000000-0000-4000-8000-000000000019',
    'water_sewage',
    'Blocked stormwater drain in Nazimabad No. 3',
    'Clogged drainage channel is causing foul standing water along the residential corner.',
    3, 'water_sewerage', 'pending', 'Nazimabad',
    24.9142, 67.0315,
    extensions.st_makepoint(67.0315, 24.9142)::extensions.geography,
    2, true, now() - interval '2 days', null
  ),

  -- ==========================================================================
  -- GARBAGE & SANITATION (Open)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000020',
    'garbage',
    'Uncollected waste overflowing skip in Saddar Burns Road',
    'The neighborhood waste container has not been emptied in five days and trash is spilling into the lane.',
    3, 'sanitation', 'confirmed', 'Saddar',
    24.8568, 67.0154,
    extensions.st_makepoint(67.0154, 24.8568)::extensions.geography,
    4, true, now() - interval '5 days', null
  ),
  (
    '00000000-0000-4000-8000-000000000021',
    'garbage',
    'Illegal dumping pile near Malir Model Colony park',
    'Construction debris and household waste have accumulated along the park boundary wall.',
    2, 'sanitation', 'pending', 'Malir',
    24.9012, 67.1814,
    extensions.st_makepoint(67.1814, 24.9012)::extensions.geography,
    1, true, now() - interval '20 hours', null
  ),

  -- ==========================================================================
  -- OTHER (Open)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000022',
    'other',
    'Leaning low-hanging utility pole in Bahadurabad',
    'A concrete utility pole near Char Minar Chowrangi is tilting toward the roadway with sagging cables.',
    4, 'power', 'confirmed', 'PECHS',
    24.8822, 67.0686,
    extensions.st_makepoint(67.0686, 24.8822)::extensions.geography,
    3, true, now() - interval '2 days', null
  ),

  -- ==========================================================================
  -- FIXED ISSUES (8 resolved issues with realistic fix times for Area Scorecard)
  -- ==========================================================================
  (
    '00000000-0000-4000-8000-000000000023',
    'streetlight',
    'Replaced LED streetlights on Khayaban-e-Ittehad',
    'Six failed LED lamps along DHA Phase 2 commercial avenue were repaired and restored.',
    3, 'power', 'fixed', 'DHA',
    24.8312, 67.0695,
    extensions.st_makepoint(67.0695, 24.8312)::extensions.geography,
    4, true, now() - interval '6 days', now() - interval '4 days 18 hours'
  ),
  (
    '00000000-0000-4000-8000-000000000024',
    'open_manhole',
    'Installed heavy manhole cover near Boat Basin',
    'Missing storm drain cover along Clifton Block 5 footpath was replaced with a reinforced cover.',
    5, 'water_sewerage', 'fixed', 'Clifton',
    24.8195, 67.0324,
    extensions.st_makepoint(67.0324, 24.8195)::extensions.geography,
    5, true, now() - interval '5 days', now() - interval '4 days 10 hours'
  ),
  (
    '00000000-0000-4000-8000-000000000025',
    'broken_road',
    'Patched major pothole cluster near Hasan Square',
    'Road maintenance crew filled and leveled the sunken patch slowing traffic toward Gulshan Block 13.',
    3, 'roads', 'fixed', 'Gulshan-e-Iqbal',
    24.9005, 67.0756,
    extensions.st_makepoint(67.0756, 24.9005)::extensions.geography,
    6, true, now() - interval '7 days', now() - interval '4 days'
  ),
  (
    '00000000-0000-4000-8000-000000000026',
    'garbage',
    'Cleared overflowing trash point in North Nazimabad Block J',
    'Solid waste team cleared the roadside pile and placed a replacement bin.',
    2, 'sanitation', 'fixed', 'North Nazimabad',
    24.9432, 67.0496,
    extensions.st_makepoint(67.0496, 24.9432)::extensions.geography,
    3, true, now() - interval '4 days', now() - interval '3 days 6 hours'
  ),
  (
    '00000000-0000-4000-8000-000000000027',
    'water_sewage',
    'Unblocked choked sewerage line in Federal B Area Block 16',
    'Jetting suction truck cleared the main line blockage and drained standing water from the street.',
    4, 'water_sewerage', 'fixed', 'Federal B Area',
    24.9368, 67.0788,
    extensions.st_makepoint(67.0788, 24.9368)::extensions.geography,
    4, true, now() - interval '5 days', now() - interval '3 days 12 hours'
  ),
  (
    '00000000-0000-4000-8000-000000000028',
    'streetlight',
    'Restored park perimeter lights in Clifton Block 8',
    'Faulty feeder breaker was replaced, bringing eight perimeter lamps back online.',
    3, 'power', 'fixed', 'Clifton',
    24.8286, 67.0365,
    extensions.st_makepoint(67.0365, 24.8286)::extensions.geography,
    3, true, now() - interval '3 days', now() - interval '2 days 4 hours'
  ),
  (
    '00000000-0000-4000-8000-000000000029',
    'broken_road',
    'Resurfaced service lane corner in DHA Phase 5',
    'Broken kerb and recessed storm grate were leveled and resurfaced.',
    2, 'roads', 'fixed', 'DHA',
    24.8012, 67.0485,
    extensions.st_makepoint(67.0485, 24.8012)::extensions.geography,
    3, true, now() - interval '4 days', now() - interval '2 days 18 hours'
  ),
  (
    '00000000-0000-4000-8000-000000000030',
    'garbage',
    'Sanitation cleanup along Nazimabad No. 2 market street',
    'Morning collection crew cleared accumulated market waste and washed down the bin pad.',
    2, 'sanitation', 'fixed', 'Nazimabad',
    24.9185, 67.0362,
    extensions.st_makepoint(67.0362, 24.9185)::extensions.geography,
    3, true, now() - interval '3 days', now() - interval '2 days 12 hours'
  );

-- Seed initial status history entries so issue detail timelines are populated
insert into public.status_history (issue_id, status, note, created_at)
select
  id,
  'pending'::public.issue_status,
  'Issue created from demo dataset (Karachi civic report).',
  created_at
from public.issues
where is_demo = true;

insert into public.status_history (issue_id, status, note, created_at)
select
  id,
  'confirmed'::public.issue_status,
  'Confirmed by nearby Karachi residents.',
  created_at + interval '3 hours'
from public.issues
where is_demo = true
  and status in ('confirmed', 'in_progress', 'fixed');

insert into public.status_history (issue_id, status, note, created_at)
select
  id,
  'in_progress'::public.issue_status,
  'Assigned to field crew for inspection and repair.',
  created_at + interval '10 hours'
from public.issues
where is_demo = true
  and status in ('in_progress', 'fixed');

insert into public.status_history (issue_id, status, note, created_at)
select
  id,
  'fixed'::public.issue_status,
  'Marked resolved after field verification (demo data).',
  coalesce(resolved_at, created_at + interval '24 hours')
from public.issues
where is_demo = true
  and status = 'fixed';

commit;

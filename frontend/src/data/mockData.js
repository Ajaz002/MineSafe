/**
 * MineSafe Mock & Configuration Data
 * Tagged clearly as [DEMO DATA] for demonstration purposes.
 * Ready for connection to the FastAPI YOLO11s inference backend.
 */

export const CLASS_METADATA = {
  0: { name: 'person', label: 'Worker / Person', category: 'worker', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)', isViolation: false },
  1: { name: 'helmet', label: 'Safety Helmet', category: 'compliant', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', isViolation: false },
  2: { name: 'no_helmet', label: 'NO HELMET', category: 'violation', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.2)', isViolation: true },
  3: { name: 'vest', label: 'Hi-Vis Vest', category: 'compliant', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', isViolation: false },
  4: { name: 'no_vest', label: 'NO VEST', category: 'violation', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.2)', isViolation: true },
  5: { name: 'gloves', label: 'Safety Gloves', category: 'compliant', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', isViolation: false },
  6: { name: 'no_gloves', label: 'NO GLOVES', category: 'violation', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.2)', isViolation: true },
  7: { name: 'goggles', label: 'Safety Goggles', category: 'compliant', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', isViolation: false },
  8: { name: 'no_goggle', label: 'NO GOGGLES', category: 'violation', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.2)', isViolation: true },
  9: { name: 'boots', label: 'Steel-Toe Boots', category: 'compliant', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', isViolation: false },
  10: { name: 'no_boots', label: 'NO BOOTS', category: 'violation', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.2)', isViolation: true },
  11: { name: 'mask', label: 'Dust / Respiration Mask', category: 'compliant', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', isViolation: false },
  12: { name: 'forklift', label: 'Forklift / Heavy Machinery', category: 'machinery', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.2)', isViolation: false }
};

export const SITE_METRICS = {
  activeWorkers: 42,
  totalDetectionsToday: 14820,
  overallComplianceRate: 91.4,
  complianceRateChange: '+2.8%',
  activeViolationsCount: 14,
  inspectedFrames: 48920,
  monitoredZones: 6,
  modelStatus: {
    name: 'YOLO11s-MineSafe',
    classes: 13,
    status: 'ONLINE',
    latency: '3.8 ms',
    fps: '263 FPS',
    precision: '84.6% (Target)',
    device: 'MineSafe Industrial Vision Engine (Edge)'
  }
};

export const EQUIPMENT_STATS = [
  { name: 'Head Protection', item: 'Safety Helmet', compliantRate: 95.8, violations: 4, icon: 'HardHat', status: 'optimal' },
  { name: 'Torso Visibility', item: 'Hi-Vis Vest', compliantRate: 93.2, violations: 7, icon: 'Shirt', status: 'optimal' },
  { name: 'Hand Protection', item: 'Safety Gloves', compliantRate: 88.5, violations: 12, icon: 'Hand', status: 'attention' },
  { name: 'Eye Protection', item: 'Safety Goggles', compliantRate: 84.1, violations: 16, icon: 'Glasses', status: 'warning' },
  { name: 'Footwear Safety', item: 'Steel-Toe Boots', compliantRate: 97.4, violations: 2, icon: 'Footprints', status: 'optimal' },
  { name: 'Respiratory', item: 'Dust Mask', compliantRate: 89.0, violations: 9, icon: 'ShieldAlert', status: 'attention' }
];

export const RECENT_AUDIT_LOGS = [
  {
    id: 'AUD-DEMO-01',
    timestamp: 'Baseline Sample',
    zone: 'Site Inspection',
    camera: 'CAM-01',
    status: 'VIOLATION',
    personId: 'WRK-01',
    violations: ['no_helmet'],
    complianceScore: 0,
    confidence: 0.94,
    snapshotUrl: '/samples/sample_no_helmet.jpg',
    actionTaken: 'Demo Reference'
  },
  {
    id: 'AUD-DEMO-02',
    timestamp: 'Baseline Sample',
    zone: 'Site Inspection',
    camera: 'CAM-02',
    status: 'COMPLIANT',
    personId: 'WRK-02',
    violations: [],
    complianceScore: 100,
    confidence: 0.98,
    snapshotUrl: '/samples/sample_complete_ppe.jpg',
    actionTaken: 'Demo Reference'
  }
];

export const HOURLY_COMPLIANCE_TREND = [
  { time: '06:00', compliance: 96, violations: 2, detections: 420 },
  { time: '07:00', compliance: 94, violations: 5, detections: 980 },
  { time: '08:00', compliance: 89, violations: 14, detections: 1450 },
  { time: '09:00', compliance: 87, violations: 18, detections: 1680 },
  { time: '10:00', compliance: 91, violations: 11, detections: 1520 },
  { time: '11:00', compliance: 93, violations: 8, detections: 1490 },
  { time: '12:00', compliance: 88, violations: 15, detections: 1120 },
  { time: '13:00', compliance: 92, violations: 9, detections: 1380 },
  { time: '14:00', compliance: 95, violations: 6, detections: 1410 }
];

export const VIOLATION_DISTRIBUTION = [
  { name: 'Missing Goggles', count: 48, fill: '#f87171' },
  { name: 'Missing Gloves', count: 36, fill: '#fb923c' },
  { name: 'Missing Vest', count: 24, fill: '#fbbf24' },
  { name: 'Missing Mask', count: 19, fill: '#a3e635' },
  { name: 'Missing Helmet', count: 12, fill: '#ef4444' },
  { name: 'Missing Boots', count: 5, fill: '#dc2626' }
];

export const ZONE_STATUS = [
  { id: 'Z1', name: 'Underground Shaft B4', risk: 'HIGH', workers: 14, compliance: 84, cameras: 3 },
  { id: 'Z2', name: 'Haulage Loading Deck', risk: 'MEDIUM', workers: 8, compliance: 92, cameras: 2 },
  { id: 'Z3', name: 'Mineral Processing Pit', risk: 'HIGH', workers: 11, compliance: 88, cameras: 4 },
  { id: 'Z4', name: 'Main Equipment Workshop', risk: 'LOW', workers: 5, compliance: 98, cameras: 2 },
  { id: 'Z5', name: 'Conveyor Gallery East', risk: 'MEDIUM', workers: 4, compliance: 95, cameras: 2 }
];

export const DEMO_PRESET_IMAGES = [
  {
    id: 'scene-complete-ppe',
    title: 'Complete PPE Gear Verification',
    category: 'Full PPE Compliant',
    description: 'Worker wearing helmet, hi-vis vest, gloves, goggles, and steel-toe boots (CC BY 4.0).',
    url: '/samples/sample_complete_ppe.jpg',
    license: 'Ultralytics Construction-PPE (CC BY 4.0)',
  },
  {
    id: 'scene-no-helmet',
    title: 'Workers Without Safety Helmets',
    category: 'Violation: No Helmet',
    description: 'Deck crew wearing hi-vis vests but missing mandatory hardhats (no_helmet).',
    url: '/samples/sample_no_helmet.jpg',
    license: 'Ultralytics Construction-PPE (CC BY 4.0)',
  },
  {
    id: 'scene-no-vest',
    title: 'Worker Missing Hi-Vis Vest',
    category: 'Violation: No Vest',
    description: 'Site worker wearing helmet and gloves without mandatory high-visibility vest (no_vest).',
    url: '/samples/sample_no_vest.jpg',
    license: 'Ultralytics Construction-PPE (CC BY 4.0)',
  },
  {
    id: 'scene-ppe-combos',
    title: 'Mixed PPE Combinations Pair',
    category: 'PPE Combinations',
    description: 'Side-by-side comparison of complete vs partial gear across boots, gloves, goggles, vest, helmet.',
    url: '/samples/sample_ppe_combinations.jpg',
    license: 'Ultralytics Construction-PPE (CC BY 4.0)',
  },
  {
    id: 'scene-multi-crew',
    title: 'Multiple Workers Excavation Crew',
    category: 'Multiple Workers',
    description: 'Seven active workers across excavation pit monitored simultaneously for helmets & vests.',
    url: '/samples/sample_multi_crew.jpg',
    license: 'Ultralytics Construction-PPE (CC BY 4.0)',
  },
  {
    id: 'scene-violation-full',
    title: 'Unprotected Worker Entry Gate',
    category: 'Violation: Multi-PPE',
    description: 'Worker entering perimeter without helmet, vest, or gloves triggering multi-violation flags.',
    url: '/samples/sample_violation_worker.jpg',
    license: 'Project Verification Sample',
  },
];

export const DEMO_PRESET_VIDEOS = [
  {
    id: 'demo-video-multi-crew',
    title: 'Multi-Worker Rail Track Crew (3 Workers)',
    description: 'Elevated angle showing 3 moving workers wearing hard hats, hi-vis vests, safety boots, and gloves (CC BY-SA 4.0).',
    url: '/samples/sample_multi_crew_trackwork.mp4',
    thumbnail: '/samples/thumb_multi_crew_trackwork.jpg',
    category: 'Multi-Worker PPE',
    duration: '7.5s',
    resolution: '720p H.264',
    license: 'Wikimedia Commons (CC BY-SA 4.0)',
  },
  {
    id: 'demo-video-rigging',
    title: 'Close-Range Rigging & Cable Gear Audit',
    description: 'Front close-up of a worker wearing safety helmet, hi-vis vest, and protective gloves inspecting steel cable rigging.',
    url: '/samples/sample_construction_workers.mp4',
    thumbnail: '/samples/thumb_construction_workers.jpg',
    category: 'Close-Up PPE',
    duration: '6.0s',
    resolution: '720p H.264',
    license: 'Project Verification Sample',
  },
];

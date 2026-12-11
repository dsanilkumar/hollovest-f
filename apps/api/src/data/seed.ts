import type { Database, Lead, Property, Employee, LeadStatus, Service } from '../../../../packages/shared/types';
import { SOURCES } from '../../../../packages/shared/types';
import { hashPassword } from '../auth/password';

/** All records are fictional DEMO DATA. Dates are generated relative to `now` so the demo never looks stale. */
export function buildSeed(passwordFor: (email: string) => string, now = new Date()): Database {
  const ago = (days: number, hours = 0) => new Date(now.getTime() - days * 864e5 - hours * 36e5).toISOString();
  const ahead = (days: number, hour: number) => {
    const d = new Date(now.getTime() + days * 864e5);
    d.setUTCHours(hour - 6, 30, 0, 0); // hour:00 IST
    return d.toISOString();
  };
  const emp = (n: number, name: string, department: string, specialization: string, expertise: string[], availability: Employee['availability'] = 'Available'): Employee =>
    ({ id: `EMP-${String(n).padStart(3, '0')}`, name, department, specialization, expertise, capacity: 8, availability });
  const employees = [
    emp(1,'Arjun Rao','Construction','Site Engineering',['Residential construction','Cost estimation']),
    emp(2,'Meera Nair','Construction','Project Management',['Commercial construction','Scheduling'],'Busy'),
    emp(3,'Priya Menon','Interior Design','Residential Interiors',['Modular kitchens','Space planning']),
    emp(4,'Karan Shetty','Interior Design','Commercial Interiors',['Office fit-outs','Lighting']),
    emp(5,'Ananya Iyer','Architecture','Residential Architecture',['Villa design','Plan approvals']),
    emp(6,'Vikram Hegde','Architecture','Commercial Architecture',['Mixed-use design','Structural coordination'],'On Leave'),
    emp(7,'Sneha Reddy','Property Sales','Land Sales',['North Bangalore plots','Documentation']),
    emp(8,'Rohit Gowda','Property Sales','Residential Sales',['Apartments','Villas']),
    emp(9,'Farah Khan','Property Sales','Commercial Sales',['Offices','Commercial land']),
  ];
  const owners: Record<Service, string[]> = { Construction: ['EMP-001','EMP-002'], 'Interior Design': ['EMP-003','EMP-004'], Architecture: ['EMP-005','EMP-006'], 'Land Purchase': ['EMP-007'], 'Residential Property': ['EMP-008','EMP-007'], 'Commercial Property': ['EMP-009'] };

  type Row = [string, Service, string, number, string, LeadStatus, number, string];
  const rows: Row[] = [
    ['Rahul Sharma','Land Purchase','Hebbal',50,'Residential land, 1200 sq. ft. plot in or near Hebbal.','Qualified',0,'Wants clear title and road access.'],
    ['Deepa Krishnan','Interior Design','Sahakar Nagar',18,'Full interiors for a 3BHK flat.','New',0,''],
    ['Imran Pasha','Construction','Yelahanka',95,'G+2 house on a 30x40 site.','New',0,''],
    ['Lakshmi Prasad','Architecture','Jakkur',12,'Architectural drawings for a duplex.','Contact Pending',1,''],
    ['Sanjay Kulkarni','Residential Property','Thanisandra',85,'2BHK apartment near a tech park.','AI Contacted',1,''],
    ['Nisha Thomas','Commercial Property','Hebbal',220,'Office space of about 2000 sq. ft.','Property Matching',2,''],
    ['Manoj Kumar','Land Purchase','Devanahalli',40,'1500 sq. ft. residential plot.','Follow-up Scheduled',2,''],
    ['Pooja Bhat','Interior Design','RT Nagar',9,'Modular kitchen and wardrobes.','Meeting Scheduled',3,''],
    ['Harish Naidu','Construction','Hennur',160,'Commercial building, ground plus three.','Negotiation',3,''],
    ['Revathi Subramanian','Residential Property','Kalyan Nagar',140,'3BHK villa in a gated community.','Converted',4,''],
    ['Ajay Verma','Architecture','Hebbal',8,'Renovation plan for an independent house.','Lost',4,''],
    ['Shalini Das','Land Purchase','Yelahanka',65,'Corner plot preferred.','Admin Assistance Required',5,''],
    ['Naveen Raj','Construction','Kogilu',70,'Turnkey house construction.','Qualified',5,''],
    ['Fatima Sheikh','Interior Design','Nagawara',15,'2BHK interiors within 3 months.','AI Contacted',6,''],
    ['George Mathew','Commercial Property','Manyata Tech Park Area',300,'Retail unit with frontage.','Qualified',6,''],
    ['Kavya Murthy','Residential Property','Hebbal',110,'2BHK ready to move.','Meeting Scheduled',7,''],
    ['Suresh Babu','Land Purchase','Jakkur',90,'2400 sq. ft. plot.','Negotiation',7,''],
    ['Anita Joshi','Architecture','Sahakar Nagar',20,'Villa design with landscaping.','Converted',8,''],
    ['Praveen Shenoy','Construction','Thanisandra',55,'First floor extension.','Contact Pending',8,''],
    ['Ritu Agarwal','Interior Design','Hebbal',25,'Villa living and dining redesign.','Converted',9,''],
    ['Mohammed Ali','Commercial Property','Hennur',180,'Warehouse or commercial land.','Follow-up Scheduled',9,''],
    ['Swathi Rao','Residential Property','Yelahanka',75,'Independent house for a family of five.','Property Matching',10,''],
    ['Dinesh Pillai','Land Purchase','Devanahalli',35,'Investment plot near the airport road.','Lost',10,''],
    ['Bhavana S','Interior Design','Kalyan Nagar',11,'Home office and study.','New',11,''],
    ['Chetan Patil','Construction','Hebbal',125,'Duplex construction.','AI Contacted',11,''],
    ['Neha Kapoor','Architecture','Hennur',30,'Plans for a rental apartment block.','Qualified',12,''],
    ['Ramesh Gupta','Residential Property','RT Nagar',95,'Resale 3BHK.','Converted',12,''],
    ['Asha Fernandes','Land Purchase','Kogilu',48,'30x40 site for a future home.','AI Contacted',13,''],
    ['Vivek Anand','Commercial Property','Nagawara',150,'Clinic space on the ground floor.','Admin Assistance Required',13,''],
    ['Tanvi Desai','Interior Design','Jakkur',14,'Rental apartment furnishing.','Follow-up Scheduled',15,''],
    ['Yusuf Ahmed','Construction','RT Nagar',60,'Structural renovation.','Contact Pending',18,''],
    ['Geetha Ramaiah','Residential Property','Sahakar Nagar',130,'Independent house with parking.','Meeting Scheduled',21,''],
  ];
  const ageDays = [0,0,0,1,1,1,1,2,3,3,3,4,5,5,6,6,6,6,7,8,8,9,10,10,10,11,12,12,13,15,18,21];
  const leads: Lead[] = rows.map(([name, service, location, lakh, requirements, status, , note], i) => {
    const days = ageDays[i]!;
    const pool = owners[service];
    const employeeId = status === 'New' || status === 'Contact Pending' ? null : pool[i % pool.length]!;
    const createdAt = ago(days, days ? i % 5 : 0);
    const last = status === 'New' ? createdAt : ago(Math.max(0, days - 1), days > 1 ? 2 : 0);
    const lead: Lead = {
      id: `L-${1001 + i}`, name, phone: `+91 00000 ${String(10001 + i)}`, email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
      service, location: `${location}, Bangalore`, budget: lakh * 100_000, requirements, source: SOURCES[(i * 5 + 1) % SOURCES.length]!,
      status, employeeId, createdAt, lastInteraction: last,
      timeline: [{ at: createdAt, type: 'created', text: 'Demo enquiry received', by: 'Seed data' }],
      notes: note ? [{ id: `N-${i}`, at: createdAt, by: 'Seed data', text: note }] : [],
    };
    if (status !== 'New') lead.timeline.push({ at: last, type: 'status', text: `Status set to ${status}`, by: 'Seed data' });
    if (i === 0) lead.plotSize = 1200;
    return lead;
  });

  type P = [Property['category'], string, number, number, string];
  const props: P[] = [
    ['Residential land','Kogilu',1200,48,'30x40 east-facing plot near Hebbal'],['Residential land','Hebbal',1200,66,'30x40 plot in a layout off Bellary Road'],
    ['Residential land','Jakkur',1500,78,'Plot in a gated layout'],['Residential land','Devanahalli',1200,36,'Plot near the airport corridor'],
    ['Residential land','Yelahanka',2400,115,'40x60 corner plot'],['Commercial land','Hennur',4000,260,'Main road commercial site'],
    ['Commercial land','Hebbal',3000,310,'Site near the Hebbal flyover'],['Independent house','Sahakar Nagar',1800,165,'3BHK independent house'],
    ['Independent house','RT Nagar',1400,120,'2BHK house with terrace'],['Independent house','Yelahanka',2000,140,'Duplex house near New Town'],
    ['Apartment','Hebbal',1150,98,'2BHK lake-side apartment'],['Apartment','Thanisandra',1080,72,'2BHK near tech parks'],
    ['Apartment','Nagawara',1550,125,'3BHK apartment'],['Apartment','Kalyan Nagar',950,64,'Compact 2BHK'],
    ['Villa','Jakkur',3200,325,'4BHK villa in a gated community'],['Villa','Hennur',2600,215,'3BHK villa with garden'],
    ['Villa','Devanahalli',2800,190,'Row villa with clubhouse access'],['Commercial property','Hebbal',2000,230,'Office floor on Outer Ring Road'],
    ['Commercial property','Manyata Tech Park Area',1200,155,'Retail unit with frontage'],['Commercial property','Nagawara',900,95,'Ground floor clinic or office space'],
    ['Apartment','Yelahanka',1250,82,'2BHK with balcony'],['Residential land','Thanisandra',1200,58,'30x40 plot in a developing layout'],
  ];
  const properties: Property[] = props.map(([category, locality, size, lakh, title], i) => ({
    id: `P-${2001 + i}`, title: `[DEMO] ${title}`, category, location: 'Bangalore', locality, size, price: lakh * 100_000,
    description: `DEMO DATA: fictional ${category.toLowerCase()} listing in ${locality}, created for demonstration only.`,
    seller: { name: `Demo Seller ${i + 1}`, contact: `seller${i + 1}@example.com` },
    availability: i % 9 === 8 ? 'Sold' : i % 7 === 6 ? 'Reserved' : 'Available',
    images: ['Exterior', 'Locality'], amenities: category.includes('land') ? ['Road access','Water line','Power'] : ['Parking','Security','Power backup'],
    approval: i % 8 === 5 ? 'Pending Review' : 'Approved', demo: true,
  }));

  const A = (id: string, name: string, responsibility: string, status: 'Simulating' | 'Idle' | 'Not configured' = 'Simulating') => ({ id, name, responsibility, status });
  const agents = [
    A('capture','Lead Capture Agent','Collects and normalises incoming enquiries'), A('voice','Voice Calling Agent','Outbound and inbound qualification calls'),
    A('whatsapp','WhatsApp Agent','Customer messaging and replies'), A('matching','Property Matching Agent','Shortlists properties against requirements'),
    A('construction','Construction Agent','Triages construction enquiries'), A('interior','Interior Design Agent','Triages interior design briefs'),
    A('architecture','Architecture Agent','Triages architecture requests','Idle'), A('followup','Follow-up Agent','Schedules and tracks follow-ups'),
    A('admin','Admin Coordination Agent','Escalates items needing a human'), A('assignment','Employee Assignment Agent','Suggests owners for leads','Idle'),
  ];
  const act: [string, string, number][] = [
    ['capture','Captured enquiry from Rahul Sharma',0],['voice','Simulated qualification call with Rahul Sharma',0],
    ['matching','Shortlisted plots for Rahul Sharma',0],['whatsapp','Simulated brochure message to Kavya Murthy',15],
    ['followup','Queued follow-up for Manoj Kumar',6],['admin','Escalated Shalini Das for admin help',11],
    ['construction','Tagged Imran Pasha enquiry as new build',2],['interior','Summarised brief from Deepa Krishnan',1],
    ['architecture','Reviewed duplex request from Lakshmi Prasad',12],['assignment','Suggested sales owner for Asha Fernandes',27],
    ['voice','Simulated call with Sanjay Kulkarni',20],['whatsapp','Simulated reply to Fatima Sheikh',0],
  ];
  const byName = (t: string) => leads.find(l => t.includes(l.name))?.id ?? null;
  const activities = act.map(([agentId, text, idx], i) => ({ id: `AC-${i + 1}`, at: new Date(now.getTime() - (i + 1) * 17 * 60_000).toISOString(), agentId, text, leadId: byName(text) ?? leads[idx]!.id, simulated: true as const }));

  const comm = (channel: 'voice' | 'whatsapp', n: number, summary: string, outcome: string, i: number) =>
    ({ id: `${channel === 'voice' ? 'C' : 'W'}-${i + 1}`, channel, leadId: leads[n]!.id, at: ago(i % 6, i + 1), summary, outcome, simulated: true as const });
  const communications = [
    ...[0,4,5,9,13,16,24,27].map((n, i) => comm('voice', n, 'Scripted demo call: requirement and budget confirmation', i % 3 === 2 ? 'No answer' : 'Connected', i)),
    ...[0,7,13,15,20,29].map((n, i) => comm('whatsapp', n, 'Scripted demo chat: shared options and next steps', i % 2 ? 'Awaiting reply' : 'Replied', i)),
  ];
  const appt = (i: number, n: number, title: string, type: 'Meeting' | 'Site Visit' | 'Consultation', days: number, hour: number) =>
    ({ id: `AP-${i}`, leadId: leads[n]!.id, employeeId: leads[n]!.employeeId ?? 'EMP-007', title, type, at: ahead(days, hour), status: 'Scheduled' as const });
  const appointments = [
    appt(1,0,'Plot visit with Rahul Sharma','Site Visit',1,11), appt(2,7,'Kitchen design review','Meeting',2,15),
    appt(3,15,'Apartment shortlist meeting','Meeting',3,10), appt(4,31,'House visit','Site Visit',4,16),
    appt(5,8,'Commercial build negotiation','Meeting',5,12), appt(6,25,'Rental block consultation','Consultation',7,14),
  ];
  const followUps = [[0,'Share title documents checklist',1],[6,'Call back about plot options',0],[20,'Send commercial land options',2],[29,'Confirm furnishing budget',-1],[3,'Make first contact',1],[18,'Collect site dimensions',3]]
    .map(([n, task, d], i) => ({ id: `F-${i + 1}`, leadId: leads[n as number]!.id, employeeId: leads[n as number]!.employeeId, task: task as string, due: ahead(d as number, 17), done: false }));
  const notifications = ['Demo: new enquiry from Imran Pasha','Demo: site visit booked for Rahul Sharma','Demo: a listing is waiting for approval','Demo: follow-up overdue for Tanvi Desai']
    .map((text, i) => ({ id: `NT-${i + 1}`, at: ago(0, i), text, read: i > 2 }));
  const actions = [['Assist Shalini Das with corner plot request',11],['Assist Vivek Anand with clinic space',28],['Assign an owner to Imran Pasha',2],['Review pending property listings',-1]]
    .map(([text, n], i) => ({ id: `AD-${i + 1}`, at: ago(i, 1), text: text as string, leadId: (n as number) >= 0 ? leads[n as number]!.id : null, done: false }));

  const passwordHash = (email: string) => hashPassword(passwordFor(email));
  const users = [
    { id: 'U-1', email: 'admin@holloconnect.demo', name: 'Demo Admin', role: 'ADMIN' as const, employeeId: null, passwordHash: passwordHash('admin@holloconnect.demo') },
    { id: 'U-2', email: 'manager@holloconnect.demo', name: 'Demo Manager', role: 'MANAGER' as const, employeeId: null, passwordHash: passwordHash('manager@holloconnect.demo') },
    { id: 'U-3', email: 'sales@holloconnect.demo', name: 'Sneha Reddy', role: 'EMPLOYEE' as const, employeeId: 'EMP-007', passwordHash: passwordHash('sales@holloconnect.demo') },
  ];
  return { version: 1, users, leads, properties, employees, agents, activities, appointments, followUps, communications, notifications, actions };
}

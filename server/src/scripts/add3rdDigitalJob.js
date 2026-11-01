import mongoose from 'mongoose';
import Job from '../models/Job.js';
import Contact from '../models/Contact.js';
import Import from '../models/Import.js';

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/job_mailer');
  console.log('Connected to MongoDB');

  const scheduledDate = new Date('2026-11-02T03:30:00.000Z'); // 9:00 AM IST

  const body = [
    'Dear Hiring Team,',
    '',
    "I came across 3rd Digital's expansion opening in Ahmedabad for React.js and Node.js Developers and would like to be considered.",
    '',
    'I am a Full Stack Developer based in Ahmedabad with hands-on experience building web applications using React.js, Next.js, Node.js, Express.js, and MongoDB.',
    '',
    "I've worked on real-world web applications, developing responsive frontends, scalable REST APIs, real-time features with Socket.IO, and background queues using Redis and BullMQ.",
    '',
    'My portfolio: https://jenypansuriya.in',
    'GitHub: https://github.com/jeny16',
    '',
    "I've attached my resume for your review. Since I am located in Ahmedabad and available immediately for on-site roles, would you be available for a brief discussion this week?",
    '',
    'Thank you for your time.',
    '',
    'Regards,',
    'Jeny Pansuriya',
    'Full Stack Developer',
    '+91 8511998086',
    'jenypansuriya2004@gmail.com'
  ].join('\n');

  const jobData = {
    company: '3rd Digital Pvt Ltd',
    role: 'React.js / Node.js Developer (1–2 Years)',
    jobType: 'specific_opening',
    hrName: '',
    hrEmail: 'hr@3rddigital.com',
    normalizedHrEmail: 'hr@3rddigital.com',
    jobUrl: 'https://lnkd.in/dcyDV9Hu',
    normalizedJobKey: '3rd digital pvt ltd::react.js / node.js developer::https://lnkd.in/dcydv9hu',
    source: 'LinkedIn Hiring Announcement (Nov 1, 2026)',
    location: 'Ahmedabad, Gujarat',
    remote: false,
    description: 'Openings for Node.js Developer (1–2 Years) and React JS Developers (1–2 Years). 5-Day Work Week, No Bond Policy, Flexible Timings, Ahmedabad on-site.',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'REST APIs'],
    techStack: 'React.js, Node.js, Express.js, MongoDB, REST APIs',
    contact: {
      hrJobTitle: 'HR / Recruitment Team',
      email: 'hr@3rddigital.com',
      hrName: '',
      phone: '',
      whatsapp: '',
      linkedin: ''
    },
    job: {
      jobUrl: 'https://lnkd.in/dcyDV9Hu',
      source: 'LinkedIn Post / Official Announcement',
      location: 'Ahmedabad, Gujarat',
      workMode: 'On-site',
      experienceRequired: '1–2 Years',
      techStack: 'React.js, Node.js, Express.js, MongoDB',
      employmentType: 'Full-Time',
      requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB'],
      postedDate: '2026-11-01'
    },
    email: {
      to: 'hr@3rddigital.com',
      subject: 'Application for React.js / Node.js Developer – 3rd Digital Pvt Ltd',
      body: body,
      status: 'not_sent'
    },
    whatsapp: {
      phone: '',
      message: "Hi Hiring Team, I noticed 3rd Digital's Ahmedabad expansion for React & Node.js Developers. I'm an Ahmedabad-based Full Stack Developer (React / Node.js) with 1-2 years experience. Portfolio: https://jenypansuriya.in. May I share my resume?",
      status: 'not_sent'
    },
    linkedin: {
      profileUrl: '',
      message: "Hi Hiring Team, I saw 3rd Digital's Ahmedabad opening for React & Node.js Developers. As an Ahmedabad-based Full Stack Developer experienced with React, Node, and MongoDB, I'd love to connect and share my resume! – Jeny Pansuriya",
      status: 'not_contacted'
    },
    tracking: {
      status: 'APPROVED',
      lastContactedAt: new Date('2026-10-06T20:38:54.549Z'),
      followUpCount: 0,
      notes: 'Ahmedabad on-site expansion opening. Preference for Gujarat candidates. Last contacted 4 weeks ago (Oct 6); applying for fresh opening announced Nov 1.'
    },
    status: 'APPROVED',
    applicationStatus: 'NOT_APPLIED',
    emailStatus: 'DRAFT',
    responseStatus: 'NO_RESPONSE',
    followUpDate: null,
    applicationChannel: 'EMAIL',
    contactVerification: {
      status: 'VERIFIED',
      reason: 'Verified HR email (hr@3rddigital.com) with active MX records'
    },
    isDuplicate: false,
    duplicateReason: '',
    jobFitScore: 95,
    jobFitReasons: [
      'Role match: Direct alignment with React & Node.js developer openings (+35%)',
      'Skill match: React.js, Node.js, Express, MongoDB, REST APIs (+30%)',
      'Location match: Ahmedabad on-site resident, matches Gujarat candidate preference (+20%)',
      'Experience match: 1–2 years required (+10%)'
    ],
    importId: new mongoose.Types.ObjectId('6ae73a3f2ba5d8e6194b042a'),
    originalFilename: 'LinkedIn_3rd_Digital_Hiring_Nov_2026',
    approvedAt: new Date(),
    personalizationReason: "Ahmedabad-based developer matching 3rd Digital's fresh 1-2 years React & Node.js openings (5-day work week, Gujarat candidate preference).",
    scheduledAt: scheduledDate,
    timeline: [
      {
        action: 'IMPORTED',
        title: 'Job Added from Hiring Announcement',
        description: 'Imported from 3rd Digital Ahmedabad hiring post (LinkedIn)',
        createdAt: new Date()
      },
      {
        action: 'SCHEDULED',
        title: 'Scheduled for 9:00 AM IST (Monday, Nov 2, 2026)',
        description: 'Target delivery: 2/11/2026, 9:00:00 am. Role variant: mern_fullstack. Match reason: Ahmedabad-based developer matching 3rd Digital fresh 1-2 years React & Node.js openings.',
        createdAt: new Date(),
        meta: {
          scheduledAt: scheduledDate.toISOString(),
          variant: 'mern_fullstack',
          reason: "Ahmedabad-based developer matching 3rd Digital's fresh 1-2 years React & Node.js openings."
        }
      }
    ]
  };

  const newJob = await Job.create(jobData);
  console.log('Job created successfully with ID:', newJob._id);

  // Update contact record
  const contact = await Contact.findOne({ email: 'hr@3rddigital.com' });
  if (contact) {
    if (!contact.jobs.some(id => String(id) === String(newJob._id))) {
      contact.jobs.push(newJob._id);
      contact.company = '3rd Digital Pvt Ltd';
      await contact.save();
      console.log('Contact updated with new job reference.');
    }
  }

  // Update Import counts
  const imp = await Import.findById('6ae73a3f2ba5d8e6194b042a');
  if (imp) {
    imp.totalRecords += 1;
    imp.validRecords += 1;
    imp.newRecords += 1;
    await imp.save();
    console.log('Import record updated.');
  }

  console.log('All done!');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});

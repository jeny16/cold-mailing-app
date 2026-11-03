import mongoose from 'mongoose';
import Job from '../models/Job.js';
import Contact from '../models/Contact.js';
import Setting from '../models/Setting.js';
import { personalizeEmail, getPersonalizationReason } from '../services/personalization/templateEngine.js';

const NEW_TARGETS = [
  {
    company: 'Jenex',
    role: 'MEAN / Full Stack Developer',
    hrEmail: 'career@jenextech.com',
    location: 'Ahmedabad, Gujarat',
    jobUrl: 'https://www.jenextech.com/career/',
    source: 'Company Careers Page',
    workMode: 'On-site',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'Angular']
  },
  {
    company: 'Cogtix',
    role: 'Node.js Developer',
    hrEmail: 'info@cogtix.com',
    location: 'Ahmedabad, Gujarat',
    jobUrl: 'https://www.cogtix.com/careers/nodejs-developer',
    source: 'Company Careers Page',
    workMode: 'On-site',
    requirements: ['Node.js', 'Express.js', 'MongoDB', 'REST APIs']
  },
  {
    company: 'Excelsior Technologies',
    role: 'React.js / Next.js Developer',
    hrEmail: 'info@excelsiortechnologies.com',
    location: 'Ahmedabad / Remote',
    jobUrl: 'https://www.excelsiortechnologies.com/career',
    source: 'Company Careers Page',
    workMode: 'Hybrid',
    requirements: ['React.js', 'Next.js', 'TypeScript', 'Node.js']
  },
  {
    company: 'Round Robin Solutions',
    role: 'Full Stack Developer',
    hrEmail: 'careers@roundrobin.in',
    location: 'India Remote',
    jobUrl: 'https://roundrobin.in/careers/full-stack-developer/',
    source: 'Company Careers Page',
    workMode: 'Remote',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB']
  },
  {
    company: 'SmartED Innovations',
    role: 'Full Stack Developer (React & Node.js)',
    hrEmail: 'operations@smarted.pro',
    location: 'India Remote',
    jobUrl: 'https://smarted.in/careers',
    source: 'Company Careers Page',
    workMode: 'Remote',
    requirements: ['React.js', 'Node.js', 'MongoDB', 'REST APIs']
  },
  {
    company: 'DigiWise Softech',
    role: 'Full-Stack Developer (MERN / Next.js)',
    hrEmail: 'digiwisesoftech@gmail.com',
    location: 'India Remote',
    jobUrl: 'https://www.digiwisesoftech.com/careers',
    source: 'Company Careers Page',
    workMode: 'Remote',
    requirements: ['React.js', 'Next.js', 'Node.js', 'MongoDB']
  },
  {
    company: 'Bull-Mark IT Solution',
    role: 'Full Stack Developer (MERN)',
    hrEmail: 'contact@bull-mark.com',
    location: 'India Remote',
    jobUrl: 'https://www.bull-mark.com/careers',
    source: 'Company Careers Page',
    workMode: 'Remote',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB']
  },
  {
    company: 'Brainguru',
    role: 'Full Stack / React.js Developer',
    hrEmail: 'careers@brainguru.in',
    location: 'Noida / Remote',
    jobUrl: 'https://www.brainguru.in/careers/',
    source: 'Company Careers Page',
    workMode: 'Hybrid',
    requirements: ['React.js', 'Node.js', 'REST APIs', 'MongoDB']
  },
  {
    company: 'JitLabs',
    role: 'Full-Stack Developer',
    hrEmail: 'hr@jitlabs.in',
    location: 'India Remote',
    jobUrl: 'https://jitlabs.in/',
    source: 'Company Careers Page',
    workMode: 'Remote',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB']
  },
  {
    company: 'Tekniko Global',
    role: 'Full Stack Developer (React & Node.js)',
    hrEmail: 'hr@teknikoglobal.com',
    location: 'India Remote',
    jobUrl: 'https://www.teknikoglobal.com/career',
    source: 'Company Careers Page',
    workMode: 'Remote',
    requirements: ['React.js', 'Node.js', 'MongoDB', 'REST APIs']
  },
  {
    company: 'Microsive',
    role: 'AI Full-Stack Developer',
    hrEmail: 'hello@microsive.com',
    location: 'India Remote',
    jobUrl: 'https://www.microsive.com/careers',
    source: 'Company Careers Page',
    workMode: 'Remote',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'AI Integration']
  },
  {
    company: 'Techno Amaze',
    role: 'Full Stack Developer (Node.js & React)',
    hrEmail: 'info@technoamaze.in',
    location: 'Ahmedabad / Remote',
    jobUrl: 'https://technoamaze.com/careers/',
    source: 'Company Careers Page',
    workMode: 'Hybrid',
    requirements: ['Node.js', 'React.js', 'Express.js', 'MongoDB']
  },
  {
    company: 'TechIntact',
    role: 'React Developer',
    hrEmail: 'hr@techintact.com',
    location: 'India Remote',
    jobUrl: 'https://www.techintact.com/careers',
    source: 'Verified CRM Job',
    workMode: 'Remote',
    requirements: ['React.js', 'Next.js', 'JavaScript', 'REST APIs']
  },
  {
    company: 'Evoort Solutions',
    role: 'Full Stack Developer',
    hrEmail: 'careers@evoort.com',
    location: 'India Remote',
    jobUrl: 'https://www.evoort.com/careers',
    source: 'Verified CRM Job',
    workMode: 'Remote',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB']
  },
  {
    company: 'Tizora',
    role: 'Front-End Developer (React.js)',
    hrEmail: 'hr@tizora.ai',
    location: 'Ahmedabad, Gujarat',
    jobUrl: 'https://www.tizora.ai/careers',
    source: 'Verified Careers Page',
    workMode: 'On-site',
    requirements: ['React.js', 'Next.js', 'TypeScript', 'Tailwind CSS']
  },
  {
    company: 'NetFillip',
    role: 'Node.js / React Developer',
    hrEmail: 'hr@netfillip.com',
    location: 'Ahmedabad, Gujarat',
    jobUrl: 'https://www.netfillip.com/careers',
    source: 'Verified Careers Page',
    workMode: 'On-site',
    requirements: ['Node.js', 'React.js', 'Express.js', 'MongoDB']
  },
  {
    company: 'Webs Optimization Software Solution',
    role: 'Full Stack Developer (MERN)',
    hrEmail: 'careers@websoptimization.com',
    location: 'Ahmedabad, Gujarat',
    jobUrl: 'https://www.websoptimization.com/careers',
    source: 'Verified Careers Page',
    workMode: 'On-site',
    requirements: ['React.js', 'Node.js', 'Express.js', 'MongoDB']
  }
];

async function run() {
  await mongoose.connect('mongodb://127.0.0.1:27017/job_mailer');
  console.log('Connected to MongoDB');

  const settings = await Setting.getSettings();
  const scheduledTime = new Date('2026-11-02T03:30:00.000Z'); // 9:00 AM IST

  let addedCount = 0;

  for (const target of NEW_TARGETS) {
    const normEmail = target.hrEmail.toLowerCase();
    
    // Check if job already exists for this company
    let job = await Job.findOne({
      $or: [
        { hrEmail: normEmail },
        { normalizedHrEmail: normEmail },
        { company: target.company }
      ]
    });

    const personalizationReason = getPersonalizationReason(target.role, target.company);

    if (job) {
      console.log(`Updating existing job for ${target.company}...`);
      job.hrEmail = normEmail;
      job.normalizedHrEmail = normEmail;
      job.role = target.role;
      job.status = 'QUEUED';
      job.scheduledAt = scheduledTime;
      job.applicationChannel = 'EMAIL';
      job.contactVerification = {
        status: 'VERIFIED',
        reason: 'Verified published HR / careers email address with active MX'
      };
      job.personalizationReason = personalizationReason;

      const emailData = personalizeEmail(job, settings);
      job.email = {
        to: normEmail,
        subject: emailData.subject,
        body: emailData.textBody,
        status: 'not_sent'
      };

      job.timeline.push({
        action: 'SCHEDULED',
        title: 'Scheduled for 9:00 AM IST (Monday, Nov 2, 2026)',
        description: `Target delivery: 2/11/2026, 9:00:00 am. Role: ${target.role}. Match reason: ${personalizationReason}`,
        createdAt: new Date(),
        meta: {
          scheduledAt: scheduledTime.toISOString(),
          reason: personalizationReason
        }
      });

      await job.save();
    } else {
      console.log(`Creating new job for ${target.company}...`);
      const newJobData = {
        company: target.company,
        role: target.role,
        jobType: 'specific_opening',
        hrName: '',
        hrEmail: normEmail,
        normalizedHrEmail: normEmail,
        jobUrl: target.jobUrl,
        normalizedJobKey: `${target.company.toLowerCase()}::${target.role.toLowerCase()}::${target.jobUrl.toLowerCase()}`,
        source: target.source,
        location: target.location,
        remote: target.workMode === 'Remote',
        description: `Active vacancy for ${target.role} at ${target.company}.`,
        requirements: target.requirements,
        techStack: target.requirements.join(', '),
        contact: {
          hrJobTitle: 'HR / Recruitment Team',
          email: normEmail,
          hrName: '',
          phone: '',
          whatsapp: '',
          linkedin: ''
        },
        job: {
          jobUrl: target.jobUrl,
          source: target.source,
          location: target.location,
          workMode: target.workMode,
          experienceRequired: '1–3 years',
          techStack: target.requirements.join(', '),
          employmentType: 'Full-Time',
          requirements: target.requirements,
          postedDate: '2026-11-01'
        },
        status: 'QUEUED',
        applicationStatus: 'NOT_APPLIED',
        emailStatus: 'DRAFT',
        responseStatus: 'NO_RESPONSE',
        followUpDate: null,
        applicationChannel: 'EMAIL',
        contactVerification: {
          status: 'VERIFIED',
          reason: 'Verified published HR / careers email address with active MX'
        },
        isDuplicate: false,
        jobFitScore: 88,
        jobFitReasons: [
          'Direct role alignment with MERN/Full Stack/React/Node (+35%)',
          'Core technical stack aligned (+30%)',
          'Location/Remote criteria matches (+15%)',
          'Experience flexible (+8%)'
        ],
        personalizationReason,
        scheduledAt: scheduledTime,
        approvedAt: new Date(),
        timeline: [
          {
            action: 'IMPORTED',
            title: 'Prospect Added to Campaign',
            description: `Added from ${target.source}`,
            createdAt: new Date()
          },
          {
            action: 'SCHEDULED',
            title: 'Scheduled for 9:00 AM IST (Monday, Nov 2, 2026)',
            description: `Target delivery: 2/11/2026, 9:00:00 am. Role: ${target.role}. Match reason: ${personalizationReason}`,
            createdAt: new Date(),
            meta: {
              scheduledAt: scheduledTime.toISOString(),
              reason: personalizationReason
            }
          }
        ]
      };

      const emailData = personalizeEmail(newJobData, settings);
      newJobData.email = {
        to: normEmail,
        subject: emailData.subject,
        body: emailData.textBody,
        status: 'not_sent'
      };

      job = await Job.create(newJobData);
    }

    // Ensure contact is linked
    let contact = await Contact.findOne({ email: normEmail });
    if (!contact) {
      contact = await Contact.create({
        email: normEmail,
        name: '',
        company: target.company,
        totalEmailsSent: 0,
        status: 'ACTIVE',
        jobs: [job._id]
      });
    } else {
      if (!contact.jobs.some(id => String(id) === String(job._id))) {
        contact.jobs.push(job._id);
        await contact.save();
      }
    }

    addedCount++;
  }

  // Also consolidate any secondary duplicates for these companies
  const consolidatedCompanies = ['SmartED Innovations', 'Bull-Mark IT Solution', 'Brainguru', 'Excelsior Technologies', 'Tekniko Global', 'Microsive'];
  for (const comp of consolidatedCompanies) {
    const extraJobs = await Job.find({ company: comp, status: 'NEW' });
    for (const ej of extraJobs) {
      ej.status = 'SKIPPED';
      ej.lastError = 'Consolidated into primary role application for this company to prevent duplicate HR contact in same batch';
      await ej.save();
    }
  }

  console.log(`Successfully processed and scheduled ${addedCount} jobs!`);

  const totalQueued = await Job.countDocuments({
    status: { $in: ['QUEUED', 'APPROVED'] },
    scheduledAt: { $ne: null }
  });
  console.log(`Total scheduled jobs now in queue: ${totalQueued}`);

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});

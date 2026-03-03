
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import {
    MOCK_MUNICIPALITIES,
    MOCK_USERS,
    MOCK_PROPOSALS,
    MOCK_AGREEMENTS,
    MOCK_PAP_MAC,
    MOCK_ALERTS,
    MOCK_ANNOUNCEMENTS
} from './mockData';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Missing Supabase environment variables in .env file');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function seed() {
    console.log('Seeding Municipalities...');
    const { error: errMuni } = await supabase.from('municipalities').upsert(MOCK_MUNICIPALITIES);
    if (errMuni) console.error('Error seeding municipalities:', errMuni);

    console.log('Seeding Users...');
    const { error: errUsers } = await supabase.from('users').upsert(MOCK_USERS);
    if (errUsers) console.error('Error seeding users:', errUsers);

    console.log('Seeding Proposals...');
    const { error: errProp } = await supabase.from('proposals').upsert(MOCK_PROPOSALS);
    if (errProp) console.error('Error seeding proposals:', errProp);

    console.log('Seeding Agreements...');
    const { error: errAgree } = await supabase.from('agreements').upsert(MOCK_AGREEMENTS);
    if (errAgree) console.error('Error seeding agreements:', errAgree);

    console.log('Seeding PapMacLimits...');
    const { error: errPap } = await supabase.from('pap_mac_limits').upsert(MOCK_PAP_MAC);
    if (errPap) console.error('Error seeding pap_mac_limits:', errPap);

    console.log('Seeding Alerts...');
    const { error: errAlerts } = await supabase.from('alerts').upsert(MOCK_ALERTS);
    if (errAlerts) console.error('Error seeding alerts:', errAlerts);

    console.log('Seeding Announcements...');
    const { error: errAnn } = await supabase.from('announcements').upsert(MOCK_ANNOUNCEMENTS);
    if (errAnn) console.error('Error seeding announcements:', errAnn);

    console.log('Seeding completed!');
}

seed();

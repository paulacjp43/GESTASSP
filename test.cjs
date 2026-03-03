
console.log('Start');
try {
    console.log('Requiring express...');
    require('express');
    console.log('Express OK');

    console.log('Requiring cors...');
    require('cors');
    console.log('Cors OK');

    console.log('Requiring googleapis...');
    require('googleapis');
    console.log('Googleapis OK');

    console.log('Requiring supabase-js...');
    const { createClient } = require('@supabase/supabase-js');
    console.log('Supabase OK');

    console.log('Initializing Express...');
    const app = require('express')();
    console.log('Express Init OK');

    console.log('Initializing Google...');
    const { google } = require('googleapis');
    const oauth2 = new google.auth.OAuth2('id', 'secret', 'http://localhost');
    console.log('Google Init OK');

    console.log('Initializing Supabase...');
    const sb = createClient('https://example.supabase.co', 'anon-key');
    console.log('Supabase Init OK');

} catch (e) {
    console.error('ERROR:', e);
}
console.log('End');

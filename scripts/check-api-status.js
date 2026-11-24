/**
 * Script to check if the HRM API is working properly
 * Usage: node scripts/check-api-status.js
 *
 * This script tests the API endpoints defined in hrmApiService
 * and reports which ones are working and which have issues.
 */

const fetch = require('node-fetch') || global.fetch;

const BASE = 'http://localhost:2003/api/hrm';

async function checkApiStatus() {
    console.log('🔍 Checking HRM API status...\n');
    const results = [];

    // Test basic connectivity
    try {
        const res = await fetch(BASE);
        const data = await res.json();
        results.push({
            endpoint: 'BASE',
            status: res.ok ? '✅ OK' : '❌ FAILED',
            response: res.ok ? 'Connected' : data?.message || 'Unknown error',
        });
    } catch (error) {
        results.push({
            endpoint: 'BASE',
            status: '❌ FAILED',
            response: error.message,
        });
    }

    // Test employee directory endpoint
    try {
        const res = await fetch(`${BASE}/employees`, {
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer test-token',
            },
        });
        const data = await res.json();
        results.push({
            endpoint: '/employees',
            status: res.ok ? '✅ OK' : '❌ FAILED',
            response: res.ok ? `Count: ${data?.result?.length || 0}` : data?.message || 'Unknown error',
        });
    } catch (error) {
        results.push({
            endpoint: '/employees',
            status: '❌ FAILED',
            response: error.message,
        });
    }

    // Test filter options endpoint
    try {
        const res = await fetch(`${BASE}/filter-options`, {
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer test-token',
            },
        });
        const data = await res.json();
        results.push({
            endpoint: '/filter-options',
            status: res.ok ? '✅ OK' : '❌ FAILED',
            response: res.ok ? `Departments: ${data?.result?.departments?.length || 0}` : data?.message || 'Unknown error',
        });
    } catch (error) {
        results.push({
            endpoint: '/filter-options',
            status: '❌ FAILED',
            response: error.message,
        });
    }

    // Print results
    console.log('='.repeat(50));
    console.log('API Endpoint Status Report');
    console.log('='.repeat(50));
    results.forEach((r) => {
        console.log(`\n${r.endpoint}: ${r.status}`);
        if (r.response) {
            console.log(`   Response: ${r.response}`);
        }
    });
    console.log('\n' + '='.repeat(50));

    // Summary
    const failed = results.filter((r) => r.status.includes('FAILED')).length;
    const total = results.length;
    console.log(`\nSummary: ${total - failed}/${total} endpoints working`);

    if (failed > 0) {
        console.log('⚠️  Some endpoints have issues. Check the server logs.');
        process.exit(1);
    } else {
        console.log('✅ All API endpoints are working properly!');
        process.exit(0);
    }
}

checkApiStatus().catch((err) => {
    console.error('❌ Error running API check:', err);
    process.exit(1);
});
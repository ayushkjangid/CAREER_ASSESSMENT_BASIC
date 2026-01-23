const http = require('http');

function request(options, data) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(body) });
                } catch (e) {
                    resolve({ status: res.statusCode, body });
                }
            });
        });
        req.on('error', reject);
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

function requestForm(options, data) {
    return new Promise((resolve, reject) => {
        const postData = new URLSearchParams(data).toString();
        options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
        options.headers['Content-Length'] = Buffer.byteLength(postData);

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(body) });
                } catch (e) {
                    resolve({ status: res.statusCode, body });
                }
            });
        });
        req.on('error', reject);
        req.write(postData);
        req.end();
    });
}

async function runTests() {
    const baseUrl = { hostname: 'localhost', port: 8000, headers: { 'Content-Type': 'application/json' } };
    const username = `testuser_${Date.now()}`;
    const password = 'password123';

    console.log('1. Register User...');
    const reg = await request({ ...baseUrl, path: '/users', method: 'POST' }, { username, password });
    console.log('Register:', reg.status, reg.body);

    if (reg.status !== 200) throw new Error('Registration failed');

    console.log('2. Login...');
    let login = await request({ ...baseUrl, path: '/token', method: 'POST' }, { username, password });
    console.log('Login JSON:', login.status, login.body);

    if (login.status !== 200) {
        console.log('JSON Login failed, trying Form...');
        login = await requestForm({ ...baseUrl, path: '/token', method: 'POST', headers: {} }, { username, password });
    }

    if (login.status !== 200 || !login.body.access_token) throw new Error('Login failed');
    const token = login.body.access_token;
    const authHeaders = { ...baseUrl.headers, 'Authorization': `Bearer ${token}` };

    console.log('3. Create Assessment...');
    const assess = await request({ ...baseUrl, path: '/assessments', method: 'POST', headers: authHeaders }, {
        name: 'Student A',
        student_class: '10th',
        aptitude_score: 85.5,
        interests: ['coding', 'music']
    });
    console.log('Create Assessment:', assess.status, assess.body);
    if (assess.status !== 200) throw new Error('Create Assessment failed');

    console.log('4. Get Assessments...');
    const list = await request({ ...baseUrl, path: '/assessments', method: 'GET', headers: authHeaders });
    console.log('List Assessments:', list.status, list.body);
    if (list.status !== 200 || !Array.isArray(list.body) || list.body.length === 0) throw new Error('List Assessments failed');

    console.log('ALL TESTS PASSED');
}

setTimeout(runTests, 3000);

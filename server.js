const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sequelize = require('./database');
const User = require('./models/User');
const Assessment = require('./models/Assessment');
const { authenticateToken, SECRET_KEY } = require('./middleware/auth');

const app = express();
const PORT = 8080; 

app.use(cors());
app.use(express.json());

sequelize.sync().then(() => {
    console.log('Database synced');
});



app.post('/users', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ detail: "Username and password required" });
        }

        const existingUser = await User.findOne({ where: { username } });
        if (existingUser) {
            return res.status(400).json({ detail: "Username already registered" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await User.create({ username, password: hashedPassword });

        res.json({ id: newUser.id, username: newUser.username });
    } catch (error) {
        console.error(error);
        res.status(500).json({ detail: "Internal Server Error" });
    }
});

app.use(express.urlencoded({ extended: true }));

app.post('/token', async (req, res) => {
    try {
        let username, password;

        if (req.body.username && req.body.password) {
            username = req.body.username;
            password = req.body.password;
        }

        if (!username || !password) {
            return res.status(401).json({ detail: "Incorrect username or password" });
        }

        const user = await User.findOne({ where: { username } });
        if (!user) {
            return res.status(401).json({ detail: "Incorrect username or password" });
        }


        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ detail: "Incorrect username or password" });
        }

        const accessToken = jwt.sign({ sub: user.username }, SECRET_KEY, { expiresIn: '60m' });
        res.json({ access_token: accessToken, token_type: "bearer" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ detail: "Internal Server Error" });
    }
});


app.post('/assessments', authenticateToken, async (req, res) => {
    try {
        const username = req.user.sub;
        const user = await User.findOne({ where: { username } });
        if (!user) return res.sendStatus(403);

        const { name, student_class, aptitude_score, interests } = req.body;

        const interestsString = Array.isArray(interests) ? interests.join(',') : interests;

        const assessment = await Assessment.create({
            name,
            student_class,
            aptitude_score,
            interests: interestsString,
            user_id: user.id
        });

        res.json(assessment);
    } catch (error) {
        console.error(error);
        res.status(500).json({ detail: "Internal Server Error" });
    }
});

app.get('/assessments', authenticateToken, async (req, res) => {
    try {
        const username = req.user.sub;
        const user = await User.findOne({ where: { username } });
        if (!user) return res.sendStatus(403);

        const assessments = await Assessment.findAll({ where: { user_id: user.id } });

        const result = assessments.map(a => ({
            id: a.id,
            name: a.name,
            student_class: a.student_class,
            aptitude_score: a.aptitude_score,
            interests: a.interests ? a.interests.split(',') : [],
            user_id: a.user_id
        }));

        res.json(result);
    } catch (error) {
        console.error(error);
        res.status(500).json({ detail: "Internal Server Error" });
    }
});

app.get('/assessments/search', authenticateToken, async (req, res) => {
  try {
    const { term } = req.query; 
    if (!term) {
      return res.status(400).json({ message: "Search term is required" });
    }

    const username = req.user.sub;
    const user = await User.findOne({ where: { username } });
    if (!user) return res.sendStatus(403);

    const assessments = await Assessment.findAll({ where: { user_id: user.id } });

    const results = assessments.filter(a =>
      a.name.toLowerCase().includes(term.toLowerCase()) ||
      a.id.toString().includes(term)
    ).map(a => ({
      id: a.id,
      name: a.name,
      student_class: a.student_class,
      aptitude_score: a.aptitude_score,
      interests: a.interests ? a.interests.split(',') : [],
      user_id: a.user_id
    }));

    res.json(results);
  } catch (error) {
    console.error("Search failed", error);
    res.status(500).json({ message: "Server error" });
  }
});
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

const express = require('express');
const app = express();
const userModel = require('./models/user');
const postModel = require('./models/post');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const cookieParser = require('cookie-parser');
const { name } = require('ejs');

app.set('view engine', "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get('/', (req, res) => {
    res.render('index');
});

app.post('/createUser', async (req, res) => {
    let { name, username, email, password, age } = req.body;

    let user = await userModel.findOne({ email });
    if (user) return res.status(500).send("User Already Exist..");

    bcrypt.genSalt(10, (err, salt) => {
        bcrypt.hash(password, salt, async (err, hash) => {
            let createdUser = await userModel.create({
                name, username, email, password: hash, age
            });
            let token = jwt.sign({ email, userId: createdUser._id }, "TalhaPathan");
            res.cookie("token", token);
            res.status(200).redirect('/profile');
        });
    });

});

app.get('/login', (req, res) => {
    res.render('login');
});

app.post('/login', async (req, res) => {
    let { email, password } = req.body;
    let user = await userModel.findOne({ email });
    if (!user) return res.status(500).send("Email not exist..");

    bcrypt.compare(password, user.password, (err, result) => {
        if (!result) {
            return res.status(500).send("Password is wrong !");
        } else {
            let token = jwt.sign({ email, userId: user._id }, "TalhaPathan");
            res.cookie("token", token);
            res.status(200).redirect('/profile');
        }
    });
});

app.post('/logout', (req, res) => {
    res.cookie("token", "");
    res.redirect('/login');
});

app.get('/profile', isLoggedIn, async (req, res) => {
    let user = await userModel.findOne({email: req.user.email}).populate("posts");
    res.render('profile', {user});
});

app.post('/createPost', isLoggedIn, async (req, res) => {
    let user = await userModel.findOne({email: req.user.email});
    let createdPost = await postModel.create({
        user: user._id, content: req.body.post
    });
    user.posts.push(createdPost._id);
    await user.save();
    res.redirect('/profile');
});

app.post('/deletePost', isLoggedIn, async (req, res) => {
    let deletedPost = await postModel.findOneAndDelete({_id: req.body.postId});
    await userModel.findOneAndUpdate({_id: deletedPost.user}, { $pull: {posts: req.body.postId}});
    res.redirect('/profile');
});

app.post('/likePost', isLoggedIn, async (req, res) => {
    let post = await postModel.findOne({_id: req.body.postId});
    if(post.likes.indexOf(req.user.userId) === -1){
        post.likes.push(req.user.userId);
    } else {
        post.likes.splice(post.likes.indexOf(req.user.userId), 1);
    }
    await post.save();
    res.redirect('/profile');
});

app.get('/editPost/:id', isLoggedIn, async (req, res) => {
    let post = await postModel.findOne({_id: req.params.id});
    res.render('edit', {post});
});

app.post('/editPost/:id', isLoggedIn, async (req, res) => {
    await postModel.findOneAndUpdate({_id: req.params.id}, { content: req.body.postContent});
    res.redirect('/profile');
});

function isLoggedIn(req, res, next) {
    if (req.cookies.token === "") return res.redirect('/login');
    let data = jwt.verify(req.cookies.token, "TalhaPathan");
    req.user = data;
    next();
}

app.listen(3000, () => {
    console.log("Server is running on https://localhost:3000");
});
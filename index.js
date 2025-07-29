require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require("cookie-parser");
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const stripe = require('stripe')(process.env.PAYMENT_GATEWAY);
const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: ["https://life-care-2e565.web.app"], credentials: true }));
app.use(express.json());
app.use(cookieParser());

// MongoDB Connection
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.tkbypit.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    const database = client.db("life_insurance");
    const policiesCollection = database.collection("policies");
    const usersCollection = database.collection("users");
    const quoteCollection = database.collection('quotes');
    const ApplicationsCollection = database.collection('application');
    const reviewsCollection = database.collection('reviews');
    const toBeAgentsCollection = database.collection('agentData');
    const blogsCollection = database.collection('blogs');
    const claimsCollection = database.collection("claims");
    const paymentCollection = database.collection('payments');
    const subscribersCollection = database.collection('subscribe');

    // USERS
    app.post('/users', async (req, res) => {
      const user = req.body;
      const existingUser = await usersCollection.findOne({ email: user.email });
      if (existingUser) return res.status(409).send({ message: "User already exists" });
      const result = await usersCollection.insertOne(user);
      res.status(201).send(result);
    });

    app.get('/users', async (req, res) => {
      const users = await usersCollection.find().sort({ created_at: -1 }).toArray();
      res.send(users);
    });

    app.get('/users/:email/role', async (req, res) => {
      const user = await usersCollection.findOne({ email: req.params.email });
      res.json({ role: user?.role || 'customer' });
    });

    app.get("/user/:email", async (req, res) => {
      const user = await usersCollection.findOne({ email: req.params.email });
      if (user) res.send(user);
      else res.status(404).send({ message: "User not found" });
    });

    app.patch("/users/:id", async (req, res) => {
      const { name, photo } = req.body;
      const result = await usersCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { name, photo } }
      );
      res.send(result);
    });

    app.patch("/user/:id", async (req, res) => {
      const { role } = req.body;
      const result = await usersCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { role } }
      );
      res.send(result);
    });

    app.delete("/users/:id", async (req, res) => {
      const result = await usersCollection.deleteOne({ _id: new ObjectId(req.params.id) });
      res.send(result);
    });

    // POLICIES
    app.get("/policies", async (req, res) => {
      const { page = 1, limit = 9, category, search } = req.query;
      const query = {};
      if (category) query.category = category;
      if (search) query.title = { $regex: search, $options: "i" };
      const total = await policiesCollection.countDocuments(query);
      const policies = await policiesCollection.find(query)
        .skip((page - 1) * limit)
        .limit(parseInt(limit))
        .toArray();
      res.send({ total, policies });
    });

    app.get("/policy", async (req, res) => {
      const policies = await policiesCollection.find().toArray();
      res.send(policies);
    });

    app.get("/policies/:id", async (req, res) => {
      const policy = await policiesCollection.findOne({ _id: new ObjectId(req.params.id) });
      if (!policy) return res.status(404).send({ message: "Policy not found" });
      res.send(policy);
    });

    app.post("/policies", async (req, res) => {
      const result = await policiesCollection.insertOne({ ...req.body, purchaseCount: 0 });
      res.send(result);
    });

    app.put("/policy/:id", async (req, res) => {
      const result = await policiesCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: req.body }
      );
      res.send(result);
    });

    app.patch("/policies/purchase/:id", async (req, res) => {
      const result = await policiesCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $inc: { purchaseCount: 1 } }
      );
      res.send(result);
    });

    app.delete("/policiesDelete/:id", async (req, res) => {
      const result = await policiesCollection.deleteOne({ _id: new ObjectId(req.params.id) });
      res.send(result);
    });

    app.get("/top-policies", async (req, res) => {
      const result = await policiesCollection.find()
        .sort({ purchaseCount: -1 })
        .limit(6)
        .toArray();
      res.send(result);
    });

    app.get("/featured-agents", async (req, res) => {
      const agents = await usersCollection.find({ role: "agent" }).sort({ experience: -1 }).limit(3).toArray();
      res.send(agents);
    });

    // AGENT REQUESTS
    app.post("/to-be-agent", async (req, res) => {
      const result = await toBeAgentsCollection.insertOne(req.body);
      res.send(result);
    });

    app.get("/to-be-agent", async (req, res) => {
      const agents = await toBeAgentsCollection.find().toArray();
      res.send(agents);
    });

    app.patch("/to-be-agent/:id", async (req, res) => {
      const result = await toBeAgentsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status: req.body.status } }
      );
      res.send(result);
    });

    // APPLICATIONS
    app.post("/applications", async (req, res) => {
      const result = await ApplicationsCollection.insertOne(req.body);
      res.send(result);
    });

    app.get("/application", async (req, res) => {
      const result = await ApplicationsCollection.find({ userEmail: req.query.email }).toArray();
      res.send(result);
    });

    app.get("/applications", async (req, res) => {
      const result = await ApplicationsCollection.find({ assignedAgent: req.query.assignedAgent }).toArray();
      res.send(result);
    });

    app.get("/applicationsAdmin", async (req, res) => {
      const result = await ApplicationsCollection.find().toArray();
      res.send(result);
    });

    app.get("/application/:id", async (req, res) => {
      const app = await ApplicationsCollection.findOne({ _id: new ObjectId(req.params.id) });
      if (!app) return res.status(404).json({ error: 'Application not found' });
      res.json(app);
    });

    app.patch("/applications/:id", async (req, res) => {
      const result = await ApplicationsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { assignedAgent: req.body.assignedAgent } }
      );
      res.send(result);
    });

    app.patch("/applications/:id/status", async (req, res) => {
      const result = await ApplicationsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status: req.body.status } }
      );
      res.send(result);
    });

    app.patch("/applications/:id/reject", async (req, res) => {
      const result = await ApplicationsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status: "Rejected", rejectionFeedback: req.body.feedback } }
      );
      res.send(result);
    });

    app.patch("/applicationStatus/:id", async (req, res) => {
      const result = await ApplicationsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status: req.body.status } }
      );
      res.send(result);
    });

    // QUOTES
    app.post('/quotes', async (req, res) => {
      const result = await quoteCollection.insertOne({ ...req.body, createdAt: new Date() });
      res.send(result);
    });

    app.get("/quotes", async (req, res) => {
      const result = await quoteCollection.find({ userEmail: req.query.email }).sort({ createdAt: -1 }).limit(1).toArray();
      if (!result.length) return res.status(404).send({ message: "Quote not found" });
      res.send(result[0]);
    });

    // CLAIMS
    app.get("/claims", async (req, res) => {
      const query = req.query.userEmail ? { userEmail: req.query.userEmail } : {};
      const result = await claimsCollection.find(query).toArray();
      res.send(result);
    });

    app.post("/claims", async (req, res) => {
      const claim = { ...req.body, status: "Pending", submittedAt: new Date() };
      const result = await claimsCollection.insertOne(claim);
      res.send(result);
    });

    app.patch("/claims/:id", async (req, res) => {
      const result = await claimsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { status: req.body.status } }
      );
      res.send(result);
    });

    // REVIEWS
    app.post("/reviews", async (req, res) => {
      const review = { ...req.body, submittedAt: new Date() };
      const result = await reviewsCollection.insertOne(review);
      res.send(result);
    });

    app.get("/reviews", async (req, res) => {
      const reviews = await reviewsCollection.find().sort({ submittedAt: -1 }).toArray();
      res.send(reviews);
    });

    // BLOGS
    app.post("/blogs", async (req, res) => {
      const result = await blogsCollection.insertOne(req.body);
      res.send(result);
    });

    app.get("/blogs", async (req, res) => {
      const result = await blogsCollection.find().sort({ publishDate: -1 }).toArray();
      res.send(result);
    });

    app.get("/blogs/:id", async (req, res) => {
      const result = await blogsCollection.findOne({ _id: new ObjectId(req.params.id) });
      res.send(result);
    });

    app.patch("/blogs/:id", async (req, res) => {
      const result = await blogsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { title: req.body.title, content: req.body.content } }
      );
      res.send(result);
    });

    

    app.delete("/blogs/:id", async (req, res) => {
      const result = await blogsCollection.deleteOne({ _id: new ObjectId(req.params.id) });
      res.send(result);
    });

    // PAYMENTS
    app.post("/create-payment-intent", async (req, res) => {
      const { amount } = req.body;
      const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency: "usd",
        payment_method_types: ["card"]
      });
      res.send({ clientSecret: paymentIntent.client_secret });
    });

    app.patch("/applications/:id/markPaid", async (req, res) => {
      const result = await ApplicationsCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: { paymentStatus: "paid" } }
      );
      res.send(result);
    });

    app.post("/payments", async (req, res) => {
      const result = await paymentCollection.insertOne(req.body);
      res.send(result);
    });

    app.get('/payments', async (req, res) => {
      const { email, policy, from, to } = req.query;
      const query = {};
      if (email) query.email = email;
      if (policy) query.policyTitle = policy;
      if (from && to) query.date = { $gte: new Date(from), $lte: new Date(to) };
      const result = await paymentCollection.find(query).sort({ date: -1 }).toArray();
      res.send(result);
    });

    // SUBSCRIBE
    app.post("/subscribers", async (req, res) => {
      const { name, email } = req.body;
      const result = await subscribersCollection.insertOne({ name, email, subscribedAt: new Date() });
      res.send(result);
    });

    console.log("✅ Backend server ready (no JWT)");
  } catch (error) {
    console.error("❌ Failed to connect:", error);
  }
}

run().catch(console.dir);

// Root route
app.get('/', (req, res) => {
  res.send('Life Sure server is running');
});

app.listen(port, () => {
  console.log(`✅ Server running on port ${port}`);
});

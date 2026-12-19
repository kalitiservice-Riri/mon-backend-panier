
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Fitaovana ilaina
app.use(cors());
app.use(express.json());

// Middleware fiarovana Admin
function verifierAdmin(req, res, next) {
    const mdpRecu = req.headers['x-admin-password'];
    if (mdpRecu === process.env.ADMIN_PASSWORD) {
        next(); // Marina ny tenimiafina, tohizo!
    } else {
        res.status(401).json({ message: "Tsy nahazo alalana (Tenimiafina diso)" });
    }
}

// Route fitsapana login avy any amin'ny React
app.post('/admin/login', (req, res) => {
    if (req.body.password === process.env.ADMIN_PASSWORD) {
        res.json({ succes: true });
    } else {
        res.status(401).json({ message: "Tenimiafina diso" });
    }
});



// 1. Fampifandraisana amin'ny MongoDB (sady miasa local no miasa ao amin'ny mongoAtlas)
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/panier";
mongoose.connect(MONGO_URI)
  .then(() => console.log("Tafiditra soa aman-tsara tamin'ny MongoDB!"))
  .catch((err) => console.error("Olana MongoDB:", err));


// 2. Famoronana "Schema" (Rafitra milaza hoeahoana ny endrik'ilay entana ao anaty DB)
const produitSchema = new mongoose.Schema({
  nom: { type: String, required: true },
  prix: { type: Number, required: true },
  image: {
    type: String,
    default: "https://placehold.co/300x200?text=Entana",
  },
});

// Famoronana "Model"
const Produit = mongoose.model('Produit', produitSchema);

// 3. ROUTE: Maka ny entana rehetra avy ao amin'ny Database fa tsy avy amin'ny tabilao tsotra intsony
app.get('/produits', async (req, res) => {
    try {
        const produits = await Produit.find(); // Maka ny entana rehetra ao amin'ny MongoDB
        res.json(produits);
    } catch (erreur) {
        res.status(500).json({ message: "Olana tamin'ny server" });
    }
});

// Fanaovana Route fanampiny kely: Raha te hampiditra entana vao avy any ivelany (Optionnel ho an'ny fanaovan-tsasatra)
app.post("/produits", verifierAdmin, async (req, res) => {
  try {
    const nouveauProduit = new Produit({
      nom: req.body.nom,
      prix: req.body.prix,
      image: req.body.image || "https://placehold.co/300x200?text=Entana",
    });
    const produitSauvegarde = await nouveauProduit.save();
    res.status(201).json(produitSauvegarde);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 1. Route PUT /produits/:id (Manova entana)
app.put("/produits/:id", verifierAdmin, async (req, res) => {
  try {
    const produitModifie = await Produit.findByIdAndUpdate(
      req.params.id,
      {
        nom: req.body.nom,
        prix: req.body.prix,
        image: req.body.image || "https://placehold.co/300x200?text=Entana",
      },
      { new: true }
    );
    res.json(produitModifie);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 2. DELETE : Mamafa entana araka ny _id-ny
app.delete('/produits/:id', verifierAdmin, async (req, res) => {
    try {
        const produitVoafafa = await Produit.findByIdAndDelete(req.params.id);

        if (!produitVoafafa) {
            return res.status(404).json({ message: "Tsy hita io entana io" });
        }

        res.json({ message: "Voafafa soa aman-tsara ilay entana!", produit: produitVoafafa });
    } catch (err) {
        res.status(400).json({ message: "Tsy nety ny famafana: " + err.message });
    }
});

// Schema ho an'ny Commande////////////////////////////////////////////////////////////////
const commandeSchema = new mongoose.Schema({
    articles: [
        {
            produitId: String,
            nom: String,
            prix: Number,
            quantite: Number,
            sousTotal: Number
        }
    ],
    total: { type: Number, required: true },
    statut: { type: String, default: 'En attente' },
    dateCommande: { type: Date, default: Date.now }
});

const Commande = mongoose.model('Commande', commandeSchema);

// POST /commandes : Mandray sy mitahiry ny commande vaovao
app.post('/commandes', async (req, res) => {
    try {
        const { articles, total } = req.body;

        if (!articles || articles.length === 0) {
            return res.status(400).json({ message: "Banga ny panier, tsy azo hamarinina ny commande." });
        }

        const nouvelleCommande = new Commande({ articles, total });
        const commandeVoatahiry = await nouvelleCommande.save();

        res.status(201).json({
            message: "Voaray sy voatahiry ao amin'ny MongoDB ny commande!",
            commande: commandeVoatahiry
        });
    } catch (err) {
        res.status(500).json({ message: "Olana tamin'ny fitehirizana commande: " + err.message });
    }
});

// GET /commandes : Mijery ny lisitry ny commandes rehetra (ilaina rehefa manamboatra pejy fijerena commande)
app.get('/commandes', async (req, res) => {
    try {
        const commandes = await Commande.find().sort({ dateCommande: -1 });
        res.json(commandes);
    } catch (err) {
        res.status(500).json({ message: "Olana tamin'ny fakana commandes: " + err.message });
    }
});

// PUT /commandes/:id : Manova ny satan'ny commande (ohatra: En attente -> Livrée)
app.put('/commandes/:id', verifierAdmin, async (req, res) => {
    try {
        const commandeNovaina = await Commande.findByIdAndUpdate(
            req.params.id,
            { statut: req.body.statut },
            { new: true }
        );

        if (!commandeNovaina) {
            return res.status(404).json({ message: "Tsy hita io commande io" });
        }

        res.json(commandeNovaina);
    } catch (err) {
        res.status(400).json({ message: "Tsy nety ny fanovana sata: " + err.message });
    }
});

// DELETE /commandes/:id : Mamafa commande
app.delete('/commandes/:id', verifierAdmin, async (req, res) => {
    try {
        const commandeVoafafa = await Commande.findByIdAndDelete(req.params.id);

        if (!commandeVoafafa) {
            return res.status(404).json({ message: "Tsy hita io commande io" });
        }

        res.json({ message: "Voafafa ilay commande!" });
    } catch (err) {
        res.status(400).json({ message: "Tsy nety ny famafana: " + err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Mandeha ny server amin'ny port: ${PORT}`);
});
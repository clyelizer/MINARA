# Liseuse

Liseuse de fichiers Markdown : expose un dossier sur internet avec une
interface moderne et responsive, en thème sombre.

## Fonctionnalités

- Exposition d'un dossier via une URL
- Navigation intuitive dans les dossiers et fil d'Ariane
- Rendu Markdown avec une typographie soignée
- Coloration syntaxique pour les fichiers de code
- Téléchargement des fichiers
- Icônes par type de fichier
- Exclusion de fichiers et dossiers
- Mode TUI interactif
- Page web de gestion
- Génération automatique d'un QR code
- Serveur MCP à ajouter pour permettre un usage externe simple par des IA et
  des applications tierces

## Installation

```bash
npm install
```

## Utilisation

### Ouvrir un dossier en local

```bash
liseuse --web
liseuse --web /chemin/vers/ton/dossier
```

### Mode TUI interactif

```bash
liseuse --tui
liseuse --tui /chemin/vers/ton/dossier
liseuse --tui --exclude node_modules,.git,dist /chemin/vers/ton/dossier
```

### Exposer un dossier sur internet avec ngrok

```bash
liseuse --expose
liseuse --expose /chemin/vers/ton/dossier
liseuse --exclude node_modules,.git --expose /chemin/vers/ton/dossier
```

Après démarrage, l'application présente l'URL publique ngrok et un QR code à
scanner.

### Arguments avancés

```bash
liseuse --expose dossier1,dossier2,fichier1.txt,fichier2.log
liseuse --web --expose
PORT=8080 liseuse --web /chemin/vers/dossier
```

## Page web de gestion

Lancer `liseuse` puis ouvrir `http://localhost:3000/manage` pour choisir le
dossier, sélectionner les exclusions, lancer le partage en local ou sur
internet et obtenir le lien et le QR code.

## Exclusions

Les exclusions peuvent être données en ligne de commande ou définies dans un
fichier `.liseuseignore` à la racine du dossier exposé :

```text
# Commentaires ignorés
node_modules
.git
dist
*.log
.env
.DS_Store
__pycache__
```

Les motifs prennent en charge les noms exacts (`node_modules`, `.git`) et les
jokers (`*.log`, `*.tmp`). Les éléments peuvent aussi être exclus depuis la
page web de gestion.

## Technologies prévues

- Node.js et Express
- Marked.js et Markdown-it
- DOMPurify
- Inquirer
- QRCode
- JavaScript sans framework côté client

## Structure prévue

```text
Liseuse/
├── package.json
├── server.js
├── public/
│   ├── index.html
│   └── manage.html
└── README.md
```

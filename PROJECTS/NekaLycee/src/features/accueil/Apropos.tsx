import { Link } from 'react-router-dom'
import { EnTete } from '@/ui'
export default function Apropos() {
  return <><EnTete titre="À propos" /><div className="pile-l lecture">
    <section className="pile"><p>NekaLycee, « mon lycée » en bambara, est une initiative Minara. L’application réunit les cours, les sujets et les corrigés du lycée, rangés par classe et par chapitre.</p><p>Elle est gratuite. Aucun compte n’est demandé pour lire, s’entraîner ou télécharger.</p></section>
    <section className="pile"><h2>D’où viennent les contenus</h2><p>Chaque document indique son auteur et sa source. Une copie d’un programme trouvée sur un autre site n’est jamais présentée comme un document officiel. Les liens externes ouvrent le site d’origine.</p><p>À ce jour, aucun programme n’a encore été authentifié auprès du ministère. Les listes de chapitres sont donc provisoires.</p><p>Les coefficients et les durées du bac viennent de l’arrêté de 2014, lu au Journal officiel. Ils restent à confirmer pour la session en cours.</p></section>
    <section className="pile"><h2>Tes données</h2><p>Ta classe, ta progression, tes notes et tes réponses restent sur ton appareil. Si tu crées un compte, qui est facultatif, nous gardons ton surnom et ton adresse e-mail sur un serveur en Europe. Tu peux le supprimer depuis Mon compte. NekaLycee n’a ni publicité ni traceur.</p></section>
    <p><Link to="/equipe">Espace de l’équipe</Link></p>
  </div></>
}

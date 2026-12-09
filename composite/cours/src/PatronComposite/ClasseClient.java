package PatronComposite;

public class ClasseClient {

	public static void main(String[] args) {
		Dossier documents = new Dossier("Documents");
		Dossier projets = new Dossier("Projets");

		FichierTXT notes = new FichierTXT("notes");
		FichierPDF cours = new FichierPDF("cours");
		FichierTXT readme = new FichierTXT("readme");
		FichierPDF rapport = new FichierPDF("rapport");

		documents.ajouter(notes);
		documents.ajouter(cours);
		documents.ajouter(projets);
		projets.ajouter(readme);
		projets.ajouter(rapport);

		System.out.println("--- Description du dossier Documents ---");
		documents.decrire();

		System.out.println("--- Premier element de Documents ---");
		documents.getElement(0).decrire();

		documents.supprimer(notes);
		System.out.println("--- Apres suppression de notes ---");
		documents.decrire();
	}
}

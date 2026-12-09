package PatronComposite;

public abstract class Element {
	protected String nom;
	protected String type;

	public Element(String nom, String type) {
		this.nom = nom;
		this.type = type;
	}

	// affiche le nom et le type de l'element
	public abstract void decrire();

	// comportement par defaut : un element simple ne peut pas contenir d'autres elements
	public void ajouter(Element e) {
		throw new UnsupportedOperationException(nom + " n'est pas un dossier");
	}

	public void supprimer(Element e) {
		throw new UnsupportedOperationException(nom + " n'est pas un dossier");
	}

	public Element getElement(int i) {
		throw new UnsupportedOperationException(nom + " n'est pas un dossier");
	}
}

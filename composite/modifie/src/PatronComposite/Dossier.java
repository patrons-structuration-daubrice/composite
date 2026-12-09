package PatronComposite;

import java.util.ArrayList;
import java.util.List;

public class Dossier extends Element {
	private List<Element> elements = new ArrayList<Element>();

	public Dossier(String nom) {
		super(nom, "dossier");
	}

	// affiche le dossier, puis la description de tous les elements qu'il contient
	@Override
	public void decrire() {
		System.out.println(nom + " (" + type + ") contient " + elements.size() + " element(s) :");
		for (Element e : elements) {
			e.decrire();
		}
	}

	@Override
	public void ajouter(Element e) {
		elements.add(e);
	}

	@Override
	public void supprimer(Element e) {
		elements.remove(e);
	}

	@Override
	public Element getElement(int i) {
		return elements.get(i);
	}
}

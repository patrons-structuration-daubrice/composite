package PatronComposite;

public class FichierPDF extends Element {

	public FichierPDF(String nom) {
		super(nom, "pdf");
	}

	@Override
	public void decrire() {
		System.out.println(nom + " (" + type + ")");
	}
}

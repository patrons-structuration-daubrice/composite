package PatronComposite;

public class FichierTXT extends Element {

	public FichierTXT(String nom) {
		super(nom, "txt");
	}

	@Override
	public void decrire() {
		System.out.println(nom + " (" + type + ")");
	}
}

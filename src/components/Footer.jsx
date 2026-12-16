import cembioLogo from "../assets/svgs/Logo-CEU-Positivo.svg";
import { API_DOCS_URLS } from "../utils/searchOptions";

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-column footer-logo">
          <img src={cembioLogo} alt="CEMBIO Logo" />
        </div>

        <div className="footer-column">
          <h4 className="footer-heading">About</h4>
          <ul>
            <li>
              <a
                href="https://cembio.uspceu.es"
                target="_blank"
                rel="noopener noreferrer"
              >
                Center for Metabolomics and Bioanalysis (CEMBIO)
              </a>
            </li>
            <li>
              <a
                href="https://www.uspceu.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                Universidad CEU San Pablo
              </a>
            </li>
            <li>
              <a
                href="https://www.uspceu.com/alumnos/facultades/eps/conoce-la-facultad"
                target="_blank"
                rel="noopener noreferrer"
              >
                Escuela Politécnica Superior
              </a>
            </li>
            <li>
              <a
                href="https://www.uspceu.com/oferta/grado/ingenieria-biomedica"
                target="_blank"
                rel="noopener noreferrer"
              >
                Laboratorio de Ingeniería Biomédica
              </a>
            </li>
          </ul>
        </div>

        <div className="footer-column">
          <h4 className="footer-heading">Contact</h4>
          <ul>
            <li>CEMBIO Universidad CEU San Pablo</li>
            <li>Urbanización Montepríncipe</li>
            <li>Carretera M-501 km 0</li>
            <li>Boadilla del Monte, 28660 Madrid</li>
            <li>
              Email: <a href="mailto:cmm.cembio@ceu.es">cmm.cembio@ceu.es</a>
            </li>
            <li>Phone: (+34) 913724711</li>
          </ul>
        </div>

        <div className="footer-column">
          <h4 className="footer-heading">Data Sources</h4>
          <ul>
            <li>
              <a
                href="https://www.genome.jp/kegg/"
                target="_blank"
                rel="noopener noreferrer"
              >
                KEGG
              </a>
            </li>
            <li>
              <a
                href="https://www.lipidmaps.org"
                target="_blank"
                rel="noopener noreferrer"
              >
                LIPID MAPS
              </a>
            </li>
            <li>
              <a
                href="https://www.hmdb.ca"
                target="_blank"
                rel="noopener noreferrer"
              >
                HMDB
              </a>
            </li>
            <li>
              <a
                href="https://www.ebi.ac.uk/chebi/"
                target="_blank"
                rel="noopener noreferrer"
              >
                ChEBI
              </a>
            </li>
            <li>
              <a
                href="https://pubchem.ncbi.nlm.nih.gov/"
                target="_blank"
                rel="noopener noreferrer"
              >
                PubChem
              </a>
            </li>
            <li>
              <a
                href="https://www.npatlas.org"
                target="_blank"
                rel="noopener noreferrer"
              >
                NP Atlas
              </a>
            </li>
            <li>
              <a
                href="https://www.knapsackfamily.com/KNApSAcK/"
                target="_blank"
                rel="noopener noreferrer"
              >
                KNApSAcK Metabolomics
              </a>
            </li>
          </ul>
        </div>

        <div className="footer-column">
          <h4 className="footer-heading">API</h4>
          <ul>
            <li>
              <a
                href={API_DOCS_URLS.swaggerUi}
                target="_blank"
                rel="noopener noreferrer"
              >
                API Docs (Swagger UI)
              </a>
            </li>
            <li>
              <a
                href={API_DOCS_URLS.openApiJson}
                target="_blank"
                rel="noopener noreferrer"
              >
                OpenAPI Spec (JSON)
              </a>
            </li>
            <li>
              <a
                href={API_DOCS_URLS.openApiYaml}
                target="_blank"
                rel="noopener noreferrer"
              >
                OpenAPI Spec (YAML)
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© CEU Mass Mediator 2026</p>
      </div>
    </footer>
  );
};

export default Footer;

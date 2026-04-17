import { Link } from "react-router-dom";

function WaitingPage() {
    return (
        <div style={{ textAlign: 'center', marginTop: '100px', padding: '20px' }}>
            <h1>⏳ Demande en cours...</h1>
            <p>Votre inscription a bien été enregistrée.</p>
            <p>Un administrateur de <strong>REGLO</strong> vérifie actuellement vos informations.</p>
            <p>Dès validation, vous pourrez vous connecter avec votre email.</p>
            <Link to="/login" className="btn-secondary">Retour au site</Link>
        </div>
    );
}

export default WaitingPage;
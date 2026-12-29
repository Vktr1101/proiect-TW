import { Link } from 'react-router-dom'
import heroImg from '../../assets/hero.jpeg'
import { useUser } from '../../hooks/useUser.js'
import './Profile.css'

// Prima pagina de dupa login
function Profile() {
  const { user } = useUser()

  return (
    <section className="page profile">
      <img className="profile-image" src={heroImg} width="1073" height="1097" alt="Selfie in oglinda la frizerie" />
      <h1>Salut, {user.name}!</h1>
      <p>{user.email}</p>
      <Link to="/projects" className="button button-primary">Vezi proiectele</Link>
    </section>
  )
}

export default Profile

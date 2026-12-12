// import { Link } from 'react-router-dom';
// import { ShieldCheck, Mail, Phone, MapPin, IdCard, ArrowLeft } from 'lucide-react';

// import Header from '../../components/Header';
// import Footer from '../../components/Footer';
// import PageStatus from '../../components/PageStatus';
// import { useAsync } from '../../hooks/useAsync';
// import { getCurrentUser } from '../../api/users';
// import { campusName } from '../../utils/campusCategories';
// import '../../styles/account.css';
// import '../../styles/admin.css';

// export default function AdminProfile() {
//     const { data: user, loading, error, reload } = useAsync(getCurrentUser, null);

//     const rows = user ? [
//         { Icon: Mail, label: 'Email', value: user.email },
//         { Icon: Phone, label: 'Phone', value: user.phone },
//         { Icon: MapPin, label: 'Campus', value: user.campus && campusName(user.campus) },
//         { Icon: IdCard, label: 'ID', value: user.universityId },
//     ].filter((r) => r.value) : [];

//     return (
//         <div className="acct adm">
//             <Header user={user} homePath="/admin/home" />

//             <main className="container acct__main">
//                 <div className="adm-head">
//                     <div>
//                         <h1 className="acct__title">My Profile</h1>
//                         <p className="acct__sub">Your administrator account.</p>
//                     </div>
//                     <Link to="/admin/home" className="btn btn--sand"><ArrowLeft size={16} /> Admin Console</Link>
//                 </div>

//                 {loading || error || !user ? (
//                     <PageStatus loading={loading} error={error} onRetry={reload} />
//                 ) : (
//                     <section className="card">
//                         <h2 className="acct-card__title">
//                             {user.fullName} <span className="acct-chip"><ShieldCheck size={12} style={{ verticalAlign: '-1px' }} /> Admin</span>
//                         </h2>
//                         <ul className="acct-list">
//                             {rows.map(({ Icon, label, value }) => (
//                                 <li key={label} className="acct-row">
//                                     <span className="acct-row__icon"><Icon size={18} /></span>
//                                     <div className="acct-row__body">
//                                         <small>{label}</small>
//                                         <strong>{value}</strong>
//                                     </div>
//                                 </li>
//                             ))}
//                         </ul>
//                     </section>
//                 )}
//             </main>

//             <Footer />
//         </div>
//     );
// }
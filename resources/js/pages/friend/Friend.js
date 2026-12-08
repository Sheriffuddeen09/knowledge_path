import { useAuth } from "../../layout/AuthProvider";
import AdminFriend from "./AdminFriend";
import StudentFriend from "./StudentFriend";

export default function Friend ({students, setStudents, setAdminIncomingRequests, adminIncomingRequests, studentIncomingRequests
                                , setStudentIncomingRequests, admins, setAdmins,
                                jobProfile, setJobProfile, show, setShow, fetchJobProfile, showSuccessModal, setShowSuccessModal,
                                showAdvertisement, setShowAdvertisement, showJobCreate, setShowJobCreate, videoCount,
                                handleVideoClick, loadingAdmin, loadingStudent, fetchStudent, fetchAdmin,
                                loadingAdminIncomingRequests, loadingStudentIncomingRequests, handlePostCreated

}) {

    const auth = useAuth();

    
    return (
        <div>
        {auth.user?.role === "student" && (
        <StudentFriend fetchMyRequests={fetchStudent} students={students} setStudents={setStudents} 
        incomingRequests={studentIncomingRequests} setIncomingRequests={setStudentIncomingRequests}
        jobProfile={jobProfile} loadingStudentIncomingRequests={loadingStudentIncomingRequests}
        setJobProfile={setJobProfile}
        fetchJobProfile={fetchJobProfile}
        handlePostCreated={handlePostCreated}
        show={show}
        setShow={setShow}
        showSuccessModal={showSuccessModal} 
        setShowSuccessModal={setShowSuccessModal}
        showAdvertisement={showAdvertisement} setShowAdvertisement={setShowAdvertisement}
        showJobCreate={showJobCreate} setShowJobCreate={setShowJobCreate}
        handleVideoClick={handleVideoClick}
        videoCount={videoCount} loadingStudent={loadingStudent}
        />
        )}
        {auth.user?.role === "admin" && (
        <AdminFriend fetchAdmin={fetchAdmin} admins={admins} setAdmins={setAdmins} 
        incomingRequests={adminIncomingRequests} setIncomingRequests={setAdminIncomingRequests}
        jobProfile={jobProfile} loadingAdminIncomingRequests={loadingAdminIncomingRequests}
        setJobProfile={setJobProfile}
        fetchJobProfile={fetchJobProfile}
        handlePostCreated={handlePostCreated}
        show={show}
        setShow={setShow}
        showSuccessModal={showSuccessModal} 
        setShowSuccessModal={setShowSuccessModal}
        showAdvertisement={showAdvertisement} setShowAdvertisement={setShowAdvertisement}
        showJobCreate={showJobCreate} setShowJobCreate={setShowJobCreate}
        handleVideoClick={handleVideoClick}
        videoCount={videoCount} loadingAdmin={loadingAdmin}
        />
        )}
        </div>
    )
}
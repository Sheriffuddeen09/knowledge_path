import { Link } from "react-router-dom";
import api from "../../Api/axios";
import toast, { Toaster } from "react-hot-toast";
import { useAuth } from "../../layout/AuthProvider";



export default function AdminFriendCard({loadingId, requestStatus, setLoadingId, admin, setAdmins, setRequestStatus,
                                         getInitial, getColor, fetchMyRequests,
                                        }) {
 
 const { user } = useAuth();
  const authReady = user !== null;

  const sendLiveRequest = async (adminId) => {
  return api.post("/api/admin-friend/request", {
    admin_id: adminId,
  });
};

  
  
    const handleRequest = async (adminId) => {
    if (loadingId !== null) return;
    if (!authReady) return;

    setLoadingId(adminId);

    try {
        await sendLiveRequest(adminId);

        // Immediately update this card's status.
        setRequestStatus(prev => ({
            ...prev,
            [adminId]: "pending",
        }));

        // Immediately remove the person from suggestions.
        setAdmins(prev =>
            prev.filter(s => s.id !== adminId)
        );

        // Immediately refresh the Pending Friend section.
        await fetchMyRequests();

        toast.success("Request sent");

    } catch (err) {
        toast.error(
            err.response?.data?.message || "Failed to send friend request"
        );
    } finally {
        setLoadingId(null);
    }
};

  const removeTemporarily = async (adminId) => {
    try {
      await api.post(`/api/admin-request/hide/${adminId}`);
      toast.success("Friend Remove");
  
      setAdmins(prev => prev.filter(p => p.id !== adminId));
    } catch (err) {
      console.error(err);
    }
  };



  return (
    <>
    <div className="p-x4"> 
   
   <Toaster position="top-right" />

    <div className=" relative inline-flex flex-wrap">
        <div
    key={admin.id}
    className="bg-white rounded-lg w-72 lg:w-56 md:w-60 h-72 overflow-hidden shadow-xl border border-gray-300 group px-4 py-2 transform transition duration-300 flex flex-col mx-auto justify-center relative"
  > 
      <Link to={`/profile/${admin.id}`}>
          {/* */}
        <div className={`sm:w-32 sm:h-32 w-24 h-24 rounded-full flex items-center 
        justify-center text-[80px] font-bold text-white mx-auto ${getColor(admin.first_name)}`}>
          {getInitial(admin.first_name)}
        </div> 

          {/* <h3 className="font-semibold text-xs mb-1 text-black text-center">
            {admin.role}
          </h3> */}
        {(admin.first_name || admin.last_name) && (
          <h3 className="font-semibold text-lg mb-1 text-black text-center">
            {admin.first_name} {admin.last_name} 
          </h3>
        )}
       </Link>



          <button
  onClick={() => handleRequest(admin.id)}
  disabled={loadingId === admin.id}
  className="text-white"
>
  {loadingId === admin.id ? (
    <p className="bg-gray-500 rounded-lg px-4 text-xs py-3 flex justify-center mx-auto items-center ">
      <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
    </p>
  ) : (
    <>
          {requestStatus[admin.id] === "declined" && (
            <p className="bg-blue-700 rounded-lg px-4 hover:scale-105  mt-3 text-sm py-3 hover:bg-blue-800">
              Add Friend
            </p>
          )}
           {requestStatus[admin.id] === "pending" && (
            <p className="bg-blue-700 rounded-lg px-4 hover:scale-105  mt-3 text-sm py-3 hover:bg-blue-800">
              Pending
            </p>
          )}

          {requestStatus[admin.id] === "accepted" && (
            <p className="bg-blue-700 rounded-lg px-4 hover:scale-105  mt-3 text-sm py-3 hover:bg-blue-800">
              Accepted
            </p>
          )}

          {!requestStatus[admin.id] && (
            <p className="bg-blue-700 rounded-lg px-4 hover:scale-105  mt-3 text-sm py-3 hover:bg-blue-800">
              Add Friend
            </p>
          )}
        </>
      )}
    </button>

        </div>
        <button
            onClick={(e) => {
              e.stopPropagation();
              removeTemporarily(admin.id);
            }}

      >
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5"
                  stroke="currentColor" class="size-8 absolute right-4 sm:right-4 top-2 p-1   bg-gray-200 rounded-full">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
              </button>
       
    </div>
    </div>
    </>

  );
}

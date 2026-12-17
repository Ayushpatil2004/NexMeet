import React, { useContext, useEffect, useRef, useState } from 'react';
import "../App.css";
import { Link, useNavigate } from "react-router-dom";
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import RestoreIcon from '@mui/icons-material/Restore';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import GetStartedButton from "../buttons/GetStartedButton.jsx";
import JAGButton from '../buttons/JAGButton.jsx';
import LoginButton from '../buttons/Loginbutton.jsx';
import RegisterButton from '../buttons/RegisterButton.jsx';
import { AuthContext } from '../contexts/AuthContext';

const getInitials = (name, username) => {
  const cleanName = (name || "").trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (username || "U").trim().slice(0, 2).toUpperCase();
};

const LandingPage = () => {
  const router = useNavigate();
  const { userData, authLoading, handleLogout } = useContext(AuthContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef(null);

  const isAuthenticated = Boolean(userData?.username && localStorage.getItem("token")?.trim());
  const initials = getInitials(userData?.name, userData?.username);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  return (
    <div className='landingPageContainer'>
      <nav>
        <div className='navHeader' onClick={() => router("/")}>
          <img src="/logo_lg.png" alt="NexMeet" />
        </div>
        <div className='navList'>
          {authLoading ? null : isAuthenticated ? (
            <div className='navProfileWrap' ref={menuRef}>
              <button
                type='button'
                className='navProfileTrigger'
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup='menu'
                aria-label='Account menu'
              >
                <span className='navAvatarCircle'>
                  {userData?.avatarUrl && !avatarFailed ? (
                    <img
                      src={userData.avatarUrl}
                      alt={userData?.name || "Profile"}
                      className='navAvatarImg'
                      referrerPolicy='no-referrer'
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    initials
                  )}
                </span>
                <KeyboardArrowDownRoundedIcon
                  className={`navAvatarChevron ${menuOpen ? 'open' : ''}`}
                  fontSize='small'
                />
              </button>

              {menuOpen ? (
                <div className='navProfileDropdown' role='menu'>
                  <div className='navProfileHeader'>
                    <span className='navProfileName'>{userData?.name || userData?.username}</span>
                    <span className='navProfileHandle'>@{userData?.username}</span>
                  </div>
                  <div className='navProfileDivider' />
                  <button
                    type='button'
                    className='navProfileItem'
                    role='menuitem'
                    onClick={() => {
                      setMenuOpen(false);
                      router("/home");
                    }}
                  >
                    <HomeOutlinedIcon fontSize='small' />
                    <span>Home Dashboard</span>
                  </button>
                  <button
                    type='button'
                    className='navProfileItem'
                    role='menuitem'
                    onClick={() => {
                      setMenuOpen(false);
                      router("/history");
                    }}
                  >
                    <RestoreIcon fontSize='small' />
                    <span>Meeting History</span>
                  </button>
                  <div className='navProfileDivider' />
                  <button
                    type='button'
                    className='navProfileItem navProfileLogout'
                    role='menuitem'
                    onClick={() => {
                      setMenuOpen(false);
                      handleLogout("/");
                    }}
                  >
                    <LogoutOutlinedIcon fontSize='small' />
                    <span>Logout</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <JAGButton tag={"Join As Guest"}></JAGButton>
              <RegisterButton tag={"Register"}></RegisterButton>
              <LoginButton tag={"Login"}></LoginButton>
            </>
          )}
        </div>
      </nav>
      <div className="landingMainContainer">
        <div>
          <h1>
            <span style={{ color: "rgb(89, 120, 243)" }}>Connect</span> with your loved ones
          </h1>
          <p>Cover a distance by NexMeet!</p>
          <div role='button'>
            <Link to={isAuthenticated ? "/home" : "/auth"}>
              <GetStartedButton></GetStartedButton>
            </Link>
          </div>
        </div>
        <div>
          <img src="/mobile.png" alt="" />
        </div>
      </div>
    </div>
  );
};

export default LandingPage;

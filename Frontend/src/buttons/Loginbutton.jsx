import React from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';

const LoginButton = ({ tag }) => {
  const navigate = useNavigate();
  return (
    <StyledWrapper>
      <button className="cssbuttons-io-button" onClick={() => navigate("/auth")}>
        <span>{tag}</span>
      </button>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .cssbuttons-io-button {
    display: flex;
    align-items: center;
    font-family: inherit;
    cursor: pointer;
    font-weight: 500;
    margin: 20px 5px;
    font-size: 17px;
    padding: 0.8em 1.5em 0.8em 1.2em;
    color: white;
    background: #ad5389;
    background: linear-gradient(
      0deg,
      rgba(77, 54, 208, 1) 0%,
      rgba(132, 116, 254, 1) 100%
    );
    border: none;
    box-shadow: 0 0.7em 1.5em -0.5em #4d36d0be;
    letter-spacing: 0.05em;
    border-radius: 20em;
  }

  @media (max-width: 640px) {
    .cssbuttons-io-button {
      margin: 2px 1px;
      font-size: 12px;
      padding: 0.58em 0.95em;
      white-space: nowrap;
    }
  }

  @media (max-width: 430px) {
    .cssbuttons-io-button {
      margin: 0;
      font-size: 11px;
      padding: 0.5em 0.82em;
    }
  }

  @media (max-width: 350px) {
    .cssbuttons-io-button {
      font-size: 10px;
      padding: 0.45em 0.7em;
    }
  }

  .cssbuttons-io-button svg {
    margin-right: 8px;
  }

  .cssbuttons-io-button:hover {
    box-shadow: 0 0.5em 1.5em -0.5em #4d36d0be;
  }

  .cssbuttons-io-button:active {
    box-shadow: 0 0.3em 1em -0.5em #4d36d0be;
  }`;

export default LoginButton;

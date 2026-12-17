import React from 'react';
import styled from 'styled-components';

const GetStartedButton = () => {
  return (
    <StyledWrapper>
      <button className="button" style={{fontFamily:"Signika Negative"}}> 
        <span style={{color:"white", display:"inline-flex", alignItems:"center", gap:"10px"}}>
          Get Started
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="2" y1="12" x2="21" y2="12" />
            <polyline points="15 6 21 12 15 18" />
          </svg>
        </span>
      </button>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .button {
    --color: rgba(88, 101, 242, 1);
    padding: 0.8em 1.7em;
    background-color: transparent;
    border-radius: .3em;
    position: relative;
    overflow: hidden;
    cursor: pointer;
    transition: .5s;
    font-weight: 400;
    font-size: 17px;
    border: 1px solid;
    font-family: "Signika Negative", sans-serif;
    text-transform: uppercase;
    color: var(--color);
    z-index: 1;
  }

  .button::before, .button::after {
    content: '';
    display: block;
    width: 50px;
    height: 50px;
    transform: translate(-50%, -50%);
    position: absolute;
    border-radius: 50%;
    z-index: -1;
    background-color: var(--color);
    transition: 1s ease;
  }

  .button::before {
    top: -1em;
    left: -1em;
  }

  .button::after {
    left: calc(100% + 1em);
    top: calc(100% + 1em);
  }

  .button:hover::before, .button:hover::after {
    height: 410px;
    width: 410px;
  }

  .button:hover {
    color: rgb(10, 25, 30);
    color: #fff;
  }

  .button:active {
    filter: brightness(.8);
  }

  @media (max-width: 640px) {
    .button {
      padding: 0.72em 1.35em;
      font-size: 15px;
    }
  }`;

export default GetStartedButton;

1. Install brew: Run the following command
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

2. validate the brew installed successfully or not
brew --version

it should return the value some thing like
Homebrew 5.1.3

3.Add home brew to the .zprofile or .zshrc 
PATH="/opt/homebrew/bin:${PATH}"
export PATH


4. Install Github
   -- Check git is installed with command git --version
	git config --global user.name "Your Name"
	git config --global user.email "your_email@example.com"


5. Setup Git hub credentials 

	a. On your Mac, open terminal and run
		ssh-add -l -E sha256
	b. Copy the public key from .ssh folder and add it in your GitHub account
6. Clone the git repository
7. Install Node.js using brew
  brew install nvm
  nvm install node
8. Download Docker desktop from docker website and install
9. Install pnpm
    brew install pnpm # installing pnpm also install with  npm install -g pnpm@latest-11 
